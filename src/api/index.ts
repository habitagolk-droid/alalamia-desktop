import { createLogger } from '@/lib/logger'
import { getAccessToken } from '@/auth/tokenHolder'
import { ApiClient } from './client'
import { readApiEnv, type ApiEnvConfig } from './config'
import { createFetchTransport } from './transport'
import { createDomainServices } from '@/services'

/**
 * Build-time defaults. They are only a starting point: the effective base URL comes from the
 * runtime settings written by the setup wizard, so an installed build can point at any backend
 * without being rebuilt. A baked URL is still honoured for pre-provisioned deployments.
 */
const buildEnv = readApiEnv(import.meta.env)

/**
 * The build-time defaults, immutable. `apiEnv` is the live view and is replaced at boot, so
 * anything that needs "what was compiled in" (not "what the operator chose") must read this.
 */
export const buildApiEnv: ApiEnvConfig = buildEnv

export type { ApiEnvConfig }

/** Live view of the effective configuration; replaced by {@link applyApiRuntime}. */
export let apiEnv: ApiEnvConfig = buildEnv

export const apiClient = new ApiClient({
  baseUrl: buildEnv.baseUrl,
  timeoutMs: buildEnv.timeoutMs,
  transport: createFetchTransport(),
  logger: createLogger({ level: import.meta.env.DEV ? 'debug' : 'warn' }),
  defaultHeaders: { accept: 'application/json' },
  tokenProvider: getAccessToken,
})

export const domainServices = createDomainServices(apiClient)

/**
 * Points the shared client at a runtime-configured backend. Called during bootstrap and again
 * whenever the operator saves a new connection, so every service picks the change up.
 */
export function applyApiRuntime(baseUrl: string | null, timeoutMs: number): ApiEnvConfig {
  apiClient.applySettings({ baseUrl, timeoutMs })
  apiEnv = { baseUrl: apiClient.settings.baseUrl, timeoutMs: apiClient.settings.timeoutMs, issues: [] }
  return apiEnv
}

export function currentApiBaseUrl(): string | null {
  return apiClient.settings.baseUrl
}
