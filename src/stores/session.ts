import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { PermissionPolicy } from '@/auth/permissions'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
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
 * In-memory session state. Nothing here is persisted, and no secrets are held beyond the
 * lifetime of the process.
 */
export const useSessionStore = defineStore('session', () => {
  const snapshot = ref<SessionSnapshot>(initialSession())
  const policy = shallowRef<PermissionPolicy>(PermissionPolicy.empty())

  const status = computed(() => snapshot.value.status)
  const subject = computed(() => snapshot.value.subject)
  const permissions = computed(() => snapshot.value.permissions)
  const expiresAt = computed(() => snapshot.value.expiresAt)
  const isAuthenticated = computed(() => snapshot.value.status === 'authenticated')

  function apply(next: SessionSnapshot): void {
    snapshot.value = next
    policy.value = PermissionPolicy.from(next.permissions)
  }

  function beginAuthorization(): void {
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
    apply(expireSession(snapshot.value))
  }

  function reset(): void {
    apply(initialSession())
  }

  function ensureFreshSession(now: number = Date.now()): void {
    const fresh = ensureFresh(snapshot.value, now)
    if (fresh !== snapshot.value) apply(fresh)
  }

  function can(permission: string): boolean {
    return policy.value.can(permission)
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
  }
})
