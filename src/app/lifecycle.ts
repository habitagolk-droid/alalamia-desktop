import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { applyApiRuntime, buildApiEnv } from '@/api'
import {
  defaultRuntimeSettings,
  loadRuntimeSettings,
  normalizeApiBaseUrl,
  parseRuntimeSettings,
  readSecureStoreAvailability,
  saveRuntimeSettings,
  serializeRuntimeSettings,
  type ApiUrlProblem,
  type RuntimeSettings,
} from '@/config/runtimeSettings'
import { probeBackend, type ConnectionProbe } from '@/config/connectionProbe'
import type { LocaleCode } from '@/locales'

/**
 * The single source of truth for "where is the app in its start-up journey".
 *
 * Every screen decision (setup wizard, login, store picker, shell) derives from this phase, so a
 * half-configured install can never render the ERP shell and a vault failure can never hide the
 * login form.
 */
export type AppPhase =
  | 'unconfigured'
  | 'configuring'
  | 'checking_connection'
  | 'ready_for_login'
  | 'authenticating'
  | 'loading_identity'
  | 'selecting_store'
  | 'authenticated'
  | 'session_expired'
  | 'offline'
  | 'fatal_error'

/** Phases in which the ERP shell is legitimate. Everything else is outside it. */
export const SHELL_PHASES: readonly AppPhase[] = ['authenticated', 'selecting_store', 'session_expired', 'offline']

export interface ReadinessItem {
  key: 'api' | 'auth' | 'secureStore' | 'settings' | 'network'
  status: 'pass' | 'warn' | 'fail'
  detail: string | null
}

export interface ConnectionStateView {
  configured: boolean
  verified: boolean
  host: string | null
}

export function hostOf(baseUrl: string | null): string | null {
  if (baseUrl === null) return null
  try {
    return new URL(baseUrl).host
  } catch {
    return null
  }
}

export function urlProblemKey(problem: ApiUrlProblem): `setup.connection.problem.${ApiUrlProblem}` {
  return `setup.connection.problem.${problem}`
}

/** Pure readiness evaluation, so the wizard and the tests agree on what "ready" means. */
export function evaluateReadiness(input: {
  settings: RuntimeSettings
  probe: ConnectionProbe | null
  secureStore: boolean | null
  online: boolean
}): ReadinessItem[] {
  const probe = input.probe
  return [
    {
      key: 'api',
      status: probe === null ? 'warn' : probe.ok ? 'pass' : 'fail',
      detail: probe === null ? null : probe.outcome,
    },
    {
      key: 'auth',
      status: probe === null ? 'warn' : probe.ok && probe.apiVersion === 'v1' ? 'pass' : probe.ok ? 'warn' : 'fail',
      detail: probe?.apiVersion ?? null,
    },
    {
      key: 'secureStore',
      status: input.secureStore === true ? 'pass' : 'warn',
      detail: input.secureStore === true ? 'os-keychain' : 'memory-only',
    },
    {
      key: 'settings',
      status: input.settings.apiBaseUrl === null ? 'fail' : 'pass',
      detail: input.settings.apiBaseUrl === null ? 'no-base-url' : hostOf(input.settings.apiBaseUrl),
    },
    {
      key: 'network',
      status: input.online ? 'pass' : 'fail',
      detail: input.online ? null : 'offline',
    },
  ]
}

export function hasBlockingFailure(items: readonly ReadinessItem[]): boolean {
  return items.some((item) => item.status === 'fail')
}

export const useAppLifecycleStore = defineStore('appLifecycle', () => {
  const settings = ref<RuntimeSettings>(defaultRuntimeSettings())
  const phase = ref<AppPhase>('unconfigured')
  const probe = shallowRef<ConnectionProbe | null>(null)
  const offline = ref(false)
  const secureStore = ref<boolean | null>(null)
  const lastUrlProblem = ref<ApiUrlProblem | null>(null)
  const fatalError = ref<string | null>(null)
  const booted = ref(false)

  const isConfigured = computed(() => settings.value.apiBaseUrl !== null)
  function isOnline(): boolean {
    if (offline.value) return false
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false
  }
  const connection = computed<ConnectionStateView>(() => ({
    configured: isConfigured.value,
    verified: probe.value?.ok === true,
    host: hostOf(settings.value.apiBaseUrl),
  }))
  const readiness = computed(() =>
    evaluateReadiness({
      settings: settings.value,
      probe: probe.value,
      secureStore: secureStore.value,
      online: isOnline(),
    }),
  )
  const readyToContinue = computed(() => !hasBlockingFailure(readiness.value))
  const online = computed(() => isOnline())

  function setPhase(next: AppPhase): void {
    phase.value = next
  }

  async function boot(): Promise<void> {
    fatalError.value = null
    try {
      settings.value = await loadRuntimeSettings()
      // A build can ship with a pre-provisioned backend (`VITE_ALALAMIA_API_BASE_URL`). It is
      // adopted only when nothing was saved yet, so an operator choice always wins.
      if (settings.value.apiBaseUrl === null && buildApiEnv.baseUrl !== null) {
        settings.value = {
          ...settings.value,
          apiBaseUrl: buildApiEnv.baseUrl,
          backendHost: hostOf(buildApiEnv.baseUrl),
        }
      }
    } catch (error) {
      settings.value = defaultRuntimeSettings()
      fatalError.value = error instanceof Error ? error.message : 'settings_unreadable'
    }
    applyApiRuntime(settings.value.apiBaseUrl, settings.value.timeoutMs)
    secureStore.value = await readSecureStoreAvailability()
    booted.value = true

    if (fatalError.value !== null) {
      phase.value = 'fatal_error'
      return
    }
    offline.value = typeof navigator !== 'undefined' && navigator.onLine === false
    phase.value = settings.value.apiBaseUrl === null ? 'unconfigured' : offline.value ? 'offline' : 'ready_for_login'
  }

  /** Verifies a candidate URL without committing it. */
  async function testConnection(candidate: string): Promise<ConnectionProbe> {
    const previousPhase = phase.value
    phase.value = 'checking_connection'
    const normalized = normalizeApiBaseUrl(candidate)
    lastUrlProblem.value = normalized.problem
    if (normalized.baseUrl === null) {
      const result: ConnectionProbe = {
        outcome: 'http-error',
        ok: false,
        status: null,
        apiVersion: null,
        latencyMs: 0,
        detail: normalized.problem,
      }
      probe.value = result
      phase.value = previousPhase
      return result
    }
    const result = await probeBackend({
      apiBaseUrl: normalized.baseUrl,
      timeoutMs: settings.value.timeoutMs,
      online: isOnline(),
    })
    probe.value = result
    phase.value = previousPhase
    return result
  }

  /**
   * Commits a verified connection. The settings document is written before the in-memory client
   * switches, so a failed write cannot leave the app pointing at a host it will forget.
   */
  async function saveConnection(candidate: string): Promise<{ ok: boolean; probe: ConnectionProbe | null }> {
    const normalized = normalizeApiBaseUrl(candidate)
    lastUrlProblem.value = normalized.problem
    if (normalized.baseUrl === null) return { ok: false, probe: null }

    const result = await probeBackend({ apiBaseUrl: normalized.baseUrl, timeoutMs: settings.value.timeoutMs })
    probe.value = result
    if (!result.ok) return { ok: false, probe: result }

    const next: RuntimeSettings = {
      ...settings.value,
      apiBaseUrl: normalized.baseUrl,
      backendHost: hostOf(normalized.baseUrl),
      onboardingCompleted: true,
      activeStoreId: null,
    }
    await saveRuntimeSettings(next)
    settings.value = next
    applyApiRuntime(next.apiBaseUrl, next.timeoutMs)
    phase.value = 'ready_for_login'
    return { ok: true, probe: result }
  }

  /** Applies preference changes without touching the stored connection. */
  async function updatePreferences(
    patch: Partial<Pick<RuntimeSettings, 'locale' | 'activeStoreId' | 'onboardingCompleted'>>,
  ): Promise<void> {
    const next = parseRuntimeSettings({ ...settings.value, ...patch })
    settings.value = next
    try {
      await saveRuntimeSettings(next)
    } catch {
      /* an unwritable settings file must not break the running session */
    }
  }

  async function setLocale(locale: LocaleCode): Promise<void> {
    await updatePreferences({ locale })
  }

  async function setActiveStore(storeId: string | null): Promise<void> {
    await updatePreferences({ activeStoreId: storeId })
  }

  /** Forgets the backend URL but keeps the locale, so the wizard can be re-run safely. */
  async function clearConnection(): Promise<void> {
    const next: RuntimeSettings = { ...defaultRuntimeSettings(), locale: settings.value.locale }
    settings.value = next
    probe.value = null
    applyApiRuntime(null, next.timeoutMs)
    phase.value = 'unconfigured'
    try {
      await saveRuntimeSettings(next)
    } catch {
      /* nothing stored, nothing to forget */
    }
  }

  function setPhaseFromSession(authenticated: boolean, needsStoreSelection: boolean, expired = false): void {
    if (!isConfigured.value) {
      phase.value = 'unconfigured'
      return
    }
    if (authenticated) {
      phase.value = needsStoreSelection ? 'selecting_store' : 'authenticated'
      return
    }
    phase.value = expired ? 'session_expired' : 'ready_for_login'
  }

  function markOffline(next: boolean): void {
    offline.value = next
    if (next && (phase.value === 'ready_for_login' || phase.value === 'authenticated')) {
      phase.value = 'offline'
    } else if (!next && phase.value === 'offline') {
      phase.value = isConfigured.value ? 'ready_for_login' : 'unconfigured'
    }
  }

  return {
    settings,
    phase,
    probe,
    offline,
    secureStore,
    lastUrlProblem,
    fatalError,
    booted,
    isConfigured,
    online,
    connection,
    readiness,
    readyToContinue,
    boot,
    setPhase,
    testConnection,
    saveConnection,
    updatePreferences,
    setLocale,
    setActiveStore,
    clearConnection,
    setPhaseFromSession,
    markOffline,
    /** Diagnostics: exactly what is stored, and it can never contain a secret. */
    settingsDocument: () => serializeRuntimeSettings(settings.value),
  }
})
