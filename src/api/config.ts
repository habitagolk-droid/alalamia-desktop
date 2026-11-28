export const API_BASE_URL_ENV = 'VITE_ALALAMIA_API_BASE_URL'
export const API_TIMEOUT_ENV = 'VITE_ALALAMIA_API_TIMEOUT_MS'

export const DEFAULT_TIMEOUT_MS = 15_000
export const MIN_TIMEOUT_MS = 1_000
export const MAX_TIMEOUT_MS = 120_000

export type ApiEnvSource = Readonly<Record<string, string | boolean | undefined>>

export interface ApiEnvConfig {
  baseUrl: string | null
  timeoutMs: number
  issues: readonly string[]
}

function readString(source: ApiEnvSource, key: string): string {
  const raw = source[key]
  return typeof raw === 'string' ? raw.trim() : ''
}

export function readApiEnv(source: ApiEnvSource): ApiEnvConfig {
  const issues: string[] = []
  const rawBaseUrl = readString(source, API_BASE_URL_ENV)
  let baseUrl: string | null = null

  if (rawBaseUrl.length > 0) {
    try {
      const parsed = new URL(rawBaseUrl)
      const localHost =
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '[::1]'
      const secure = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && localHost)
      if (parsed.username.length > 0 || parsed.password.length > 0) {
        issues.push(`${API_BASE_URL_ENV} must not contain credentials`)
      } else if (!secure) {
        issues.push(`${API_BASE_URL_ENV} must use https (http is allowed only for localhost)`)
      } else {
        baseUrl = parsed.toString().replace(/\/+$/, '')
      }
    } catch {
      issues.push(`${API_BASE_URL_ENV} is not a valid absolute URL`)
    }
  }

  const rawTimeout = readString(source, API_TIMEOUT_ENV)
  let timeoutMs = DEFAULT_TIMEOUT_MS
  if (rawTimeout.length > 0) {
    const parsedTimeout = Number(rawTimeout)
    if (!Number.isInteger(parsedTimeout) || parsedTimeout < MIN_TIMEOUT_MS || parsedTimeout > MAX_TIMEOUT_MS) {
      issues.push(`${API_TIMEOUT_ENV} must be an integer between ${MIN_TIMEOUT_MS} and ${MAX_TIMEOUT_MS}`)
    } else {
      timeoutMs = parsedTimeout
    }
  }

  return { baseUrl, timeoutMs, issues }
}
