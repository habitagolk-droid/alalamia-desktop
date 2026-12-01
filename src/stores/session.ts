import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { PermissionPolicy } from '@/auth/permissions'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import type { SessionGrants, SessionStoreRef } from '@/auth/authService'
import { getSessionGateway, type EstablishedSession } from '@/auth/sessionService'
import {
  ensureFresh,
  establishSession as buildSession,
  expireSession,
  resetSession,
  startAuthorization,
  startRefresh,
  type SessionDescriptor,
  type SessionSnapshot,
} from '@/auth/sessionState'

export type ApiAuthFailure = 'expired' | 'forbidden' | 'ignored'

function initialSession(): SessionSnapshot {
  return resetSession(AUTH_RUNTIME_ENABLED ? 'anonymous' : 'unconfigured')
}

/**
 * Session state for the shell.
 *
 * Grants come from `/auth/me` and are never derived locally. The access token is held by the
 * API client in memory; the refresh token is held by the OS credential store. Neither is
 * written to webview storage.
 */
export const useSessionStore = defineStore('session', () => {
  const snapshot = ref<SessionSnapshot>(initialSession())
  const policy = shallowRef<PermissionPolicy>(PermissionPolicy.empty())
  const grants = shallowRef<SessionGrants | null>(null)
  const persisted = ref(false)
  const activeStoreId = ref<string | null>(null)
  /** Store chosen on a previous run; honoured only if the current grants still contain it. */
  const preferredStoreId = ref<string | null>(null)
  const lastError = ref<string | null>(null)
  let restoreInFlight: Promise<boolean> | null = null

  const status = computed(() => snapshot.value.status)
  const subject = computed(() => snapshot.value.subject)
  const permissions = computed(() => snapshot.value.permissions)
  const expiresAt = computed(() => snapshot.value.expiresAt)
  const isAuthenticated = computed(() => snapshot.value.status === 'authenticated')
  const userName = computed(() => grants.value?.user.name ?? null)
  const stores = computed<readonly SessionStoreRef[]>(() => grants.value?.stores ?? [])
  /**
   * True when the account has more than one store and has not picked one yet. The router keeps
   * the shell away from such a session until the picker stores a choice.
   */
  const needsStoreSelection = computed(() => isAuthenticated.value && stores.value.length > 1 && activeStoreId.value === null)
  const activeStore = computed<SessionStoreRef | null>(
    () => stores.value.find((store) => store.id === activeStoreId.value) ?? stores.value[0] ?? null,
  )

  function apply(next: SessionSnapshot): void {
    snapshot.value = next
    policy.value = PermissionPolicy.from(next.permissions)
  }

  function beginAuthorization(): void {
    lastError.value = null
    apply(startAuthorization())
  }

  function establish(descriptor: SessionDescriptor, now: number = Date.now()): void {
    apply(buildSession(descriptor, now))
  }

  function beginRefresh(now: number = Date.now()): boolean {
    const fresh = ensureFresh(snapshot.value, now)
    if (fresh !== snapshot.value) apply(fresh)
    if (fresh.status !== 'authenticated') return false
    apply(startRefresh(fresh))
    return true
  }

  function completeRefresh(descriptor: SessionDescriptor, now: number = Date.now()): void {
    if (snapshot.value.status !== 'refreshing') {
      throw new Error('Cannot complete a refresh that was not started.')
    }
    apply(buildSession(descriptor, now))
  }

  function expire(): void {
    lastError.value = null
    apply(expireSession(snapshot.value))
  }

  function reset(): void {
    grants.value = null
    persisted.value = false
    activeStoreId.value = null
    preferredStoreId.value = null
    lastError.value = null
    apply(initialSession())
  }

  function ensureFreshSession(now: number = Date.now()): void {
    const fresh = ensureFresh(snapshot.value, now)
    if (fresh !== snapshot.value) apply(fresh)
  }

  function can(permission: string): boolean {
    return policy.value.can(permission)
  }

  function applyEstablished(established: EstablishedSession): void {
    grants.value = established.grants
    persisted.value = established.persisted
    const available = established.grants.stores
    const preferred = preferredStoreId.value
    if (activeStoreId.value === null || !available.some((store) => store.id === activeStoreId.value)) {
      activeStoreId.value =
        preferred !== null && available.some((store) => store.id === preferred)
          ? preferred
          : available.length === 1
            ? available[0]!.id
            : null
    }
    establish({
      subject: established.grants.user.id,
      permissions: established.grants.permissions,
      expiresAt: established.accessExpiresAt,
    })
  }

  async function signIn(email: string, password: string): Promise<boolean> {
    beginAuthorization()
    try {
      applyEstablished(await getSessionGateway().signIn(email.trim(), password))
      return isAuthenticated.value
    } catch (error) {
      lastError.value = error instanceof Error ? error.message : 'sign_in_failed'
      apply(resetSession(AUTH_RUNTIME_ENABLED ? 'anonymous' : 'unconfigured'))
      throw error
    }
  }

  /**
   * Re-establishes a session from the stored refresh token, if the platform holds one.
   * Concurrent callers (app bootstrap, router guard, a view retrying) await one attempt.
   */
  async function restoreSession(): Promise<boolean> {
    if (!AUTH_RUNTIME_ENABLED) return false
    if (restoreInFlight === null) {
      restoreInFlight = runRestore().finally(() => {
        restoreInFlight = null
      })
    }
    return restoreInFlight
  }

  async function runRestore(): Promise<boolean> {
    apply(startAuthorization())
    try {
      const established = await getSessionGateway().restore()
      if (established === null) {
        apply(resetSession('anonymous'))
        return false
      }
      applyEstablished(established)
      return isAuthenticated.value
    } catch {
      apply(resetSession('anonymous'))
      return false
    }
  }

  async function signOut(): Promise<void> {
    try {
      await getSessionGateway().signOut()
    } finally {
      reset()
    }
  }

  function setActiveStore(storeId: string): void {
    if (stores.value.some((store) => store.id === storeId)) {
      activeStoreId.value = storeId
      preferredStoreId.value = storeId
    }
  }

  /** Store picker entry point; also remembered for the next start-up. */
  function chooseStore(storeId: string): string | null {
    setActiveStore(storeId)
    return activeStoreId.value
  }

  function setPreferredStore(storeId: string | null): void {
    preferredStoreId.value = storeId
    if (storeId !== null && stores.value.some((store) => store.id === storeId)) activeStoreId.value = storeId
  }

  /**
   * Maps an API failure to a session event. 401 drops every grant; 403 keeps the session
   * because it only means this operation is not permitted for the current subject.
   */
  function handleApiFailure(httpStatus: number): ApiAuthFailure {
    if (httpStatus === 401) {
      expire()
      return 'expired'
    }
    if (httpStatus === 403) return 'forbidden'
    return 'ignored'
  }

  return {
    snapshot,
    policy,
    grants,
    persisted,
    lastError,
    activeStoreId,
    activeStore,
    stores,
    preferredStoreId,
    needsStoreSelection,
    userName,
    status,
    subject,
    permissions,
    expiresAt,
    isAuthenticated,
    beginAuthorization,
    establish,
    beginRefresh,
    completeRefresh,
    expire,
    reset,
    ensureFreshSession,
    can,
    handleApiFailure,
    signIn,
    restoreSession,
    signOut,
    setActiveStore,
    chooseStore,
    setPreferredStore,
  }
})
