import { createLogger } from '@/lib/logger'
import { getAccessToken } from '@/auth/tokenHolder'
import { ApiClient } from './client'
import { readApiEnv, type ApiEnvConfig } from './config'
import { createFetchTransport } from './transport'
import { createDomainServices } from '@/services'

const env = readApiEnv(import.meta.env)

export type { ApiEnvConfig }

export const apiEnv = env

export const apiClient = new ApiClient({
  baseUrl: env.baseUrl,
  timeoutMs: env.timeoutMs,
  transport: createFetchTransport(),
  logger: createLogger({ level: import.meta.env.DEV ? 'debug' : 'warn' }),
  defaultHeaders: { accept: 'application/json' },
  tokenProvider: getAccessToken,
})

export const domainServices = createDomainServices(apiClient)
