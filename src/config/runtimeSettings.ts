import { invoke } from '@tauri-apps/api/core'
import { isTauriRuntime } from '@/lib/tauri'
import type { LocaleCode } from '@/locales'
import { DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS, MIN_TIMEOUT_MS } from '@/api/config'

/**
 * Non-secret runtime settings. They are edited by the setup wizard and persisted by the Rust
 * side next to the app config, so an installed build can be pointed at a backend without
 * rebuilding it. Credentials and tokens are never part of this document.
 */
export const SETTINGS_SCHEMA_VERSION = 1
/** Browser-only fallback key. It holds configuration, never session material. */
export const BROWSER_SETTINGS_KEY = 'alalamia.desktop.settings.browser'

export interface RuntimeSettings {
  schemaVersion: number
  apiBaseUrl: string | null
  timeoutMs: number
  locale: LocaleCode
  onboardingCompleted: boolean
  activeStoreId: string | null
  /** Host shown in the UI after a successful connection test; no secrets. */
  backendHost: string | null
}

export type ApiUrlProblem =
  | 'empty'
  | 'not-absolute'
  | 'unsupported-scheme'
  | 'insecure'
  | 'credentials'
  | 'query'
  | 'unsupported-path'

export interface ApiUrlResult {
  baseUrl: string | null
  problem: ApiUrlProblem | null
}

export function defaultRuntimeSettings(): RuntimeSettings {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    apiBaseUrl: null,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    locale: 'ar',
    onboardingCompleted: false,
    activeStoreId: null,
    backendHost: null,
  }
}

function isLoopback(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

/**
 * Accepts what an operator is likely to paste (`https://host/api/v1`, trailing slashes, mixed
 * case host) and returns the base the contract paths expect (`https://host/api`).
 *
 * The contract paths already carry `/v1`, so a trailing `/v1` is dropped instead of being
 * duplicated into `/v1/v1/...`. Anything else is preserved, which keeps path-prefixed
 * deployments working.
 */
export function normalizeApiBaseUrl(raw: string): ApiUrlResult {
  const trimmed = raw.trim()
  if (trimmed.length === 0) return { baseUrl: null, problem: 'empty' }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { baseUrl: null, problem: 'not-absolute' }
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { baseUrl: null, problem: 'unsupported-scheme' }
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return { baseUrl: null, problem: 'credentials' }
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    return { baseUrl: null, problem: 'query' }
  }
  if (parsed.protocol === 'http:' && !isLoopback(parsed.hostname)) {
    return { baseUrl: null, problem: 'insecure' }
  }

  const path = parsed.pathname.replace(/\/+$/, '')
  const withoutVersion = path.endsWith('/v1') ? path.slice(0, -3) : path
  if (withoutVersion.includes('/v1/')) return { baseUrl: null, problem: 'unsupported-path' }

  const base = `${parsed.protocol}//${parsed.host}${withoutVersion.replace(/\/+$/, '')}`
  return { baseUrl: base, problem: null }
}

/** The stored host can be stale after a hand-edited document, so the URL always wins. */
function hostFrom(baseUrl: string | null, stored: unknown): string | null {
  if (baseUrl === null) return null
  try {
    return new URL(baseUrl).host
  } catch {
    return typeof stored === 'string' && stored.length > 0 ? stored : null
  }
}

export function parseRuntimeSettings(raw: unknown): RuntimeSettings {
  const fallback = defaultRuntimeSettings()
  if (typeof raw !== 'object' || raw === null) return fallback
  const record = raw as Record<string, unknown>

  const baseUrlRaw = typeof record.apiBaseUrl === 'string' ? record.apiBaseUrl : ''
  const normalized = baseUrlRaw.length > 0 ? normalizeApiBaseUrl(baseUrlRaw) : { baseUrl: null, problem: 'empty' }

  const timeout = typeof record.timeoutMs === 'number' ? Math.trunc(record.timeoutMs) : DEFAULT_TIMEOUT_MS
  const locale: LocaleCode = record.locale === 'en' ? 'en' : 'ar'

  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    apiBaseUrl: normalized.baseUrl,
    timeoutMs: timeout >= MIN_TIMEOUT_MS && timeout <= MAX_TIMEOUT_MS ? timeout : DEFAULT_TIMEOUT_MS,
    locale,
    onboardingCompleted: record.onboardingCompleted === true && normalized.baseUrl !== null,
    activeStoreId: typeof record.activeStoreId === 'string' && record.activeStoreId.length > 0 ? record.activeStoreId : null,
    backendHost: hostFrom(normalized.baseUrl, record.backendHost),
  }
}

export function serializeRuntimeSettings(settings: RuntimeSettings): string {
  return JSON.stringify({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    apiBaseUrl: settings.apiBaseUrl,
    timeoutMs: settings.timeoutMs,
    locale: settings.locale,
    onboardingCompleted: settings.onboardingCompleted,
    activeStoreId: settings.activeStoreId,
    backendHost: settings.backendHost,
  })
}

export interface SettingsStorage {
  read(): Promise<string | null>
  write(document: string): Promise<void>
  clear(): Promise<void>
}

/** Tauri runtime: the Rust `settings_*` commands write into the app config directory. */
function tauriStorage(): SettingsStorage {
  return {
    read: () => invoke<string | null>('settings_read'),
    write: (document) => invoke('settings_write', { document }),
    clear: async () => {
      await invoke('settings_write', { document: serializeRuntimeSettings(defaultRuntimeSettings()) })
    },
  }
}

/**
 * Browser fallback for `npm run dev`. It only exists so a developer can exercise the wizard
 * without a packaged build; it stores no tokens, and the desktop build never reaches it.
 */
function browserStorage(): SettingsStorage {
  return {
    async read() {
      try {
        return globalThis.localStorage?.getItem(BROWSER_SETTINGS_KEY) ?? null
      } catch {
        return null
      }
    },
    async write(document) {
      try {
        globalThis.localStorage?.setItem(BROWSER_SETTINGS_KEY, document)
      } catch {
        /* a blocked storage still leaves the in-memory settings usable */
      }
    },
    async clear() {
      try {
        globalThis.localStorage?.removeItem(BROWSER_SETTINGS_KEY)
      } catch {
        /* ignore */
      }
    },
  }
}

export function createSettingsStorage(): SettingsStorage {
  return isTauriRuntime() ? tauriStorage() : browserStorage()
}

export async function loadRuntimeSettings(storage: SettingsStorage = createSettingsStorage()): Promise<RuntimeSettings> {
  try {
    const document = await storage.read()
    if (document === null || document.length === 0) return defaultRuntimeSettings()
    return parseRuntimeSettings(JSON.parse(document))
  } catch {
    return defaultRuntimeSettings()
  }
}

export async function saveRuntimeSettings(
  settings: RuntimeSettings,
  storage: SettingsStorage = createSettingsStorage(),
): Promise<void> {
  await storage.write(serializeRuntimeSettings(settings))
}

/** Whether the OS can hold the refresh token, so the UI can state it instead of guessing. */
export async function readSecureStoreAvailability(): Promise<boolean> {
  if (!isTauriRuntime()) return false
  try {
    return await invoke<boolean>('secure_store_available')
  } catch {
    return false
  }
}
