import { computed, type ComputedRef } from 'vue'
import { apiEnv, type ApiEnvConfig } from '@/api'
import type { MessageKey } from '@/locales'

export type ConnectionState = 'not-configured' | 'invalid' | 'configured'

export interface ConnectionDescriptor {
  state: ConnectionState
  labelKey: MessageKey
  hintKey: MessageKey
  /** True only when a backend host exists; still unverified — no request is made. */
  hasBaseUrl: boolean
}

export function describeConnection(config: ApiEnvConfig): ConnectionDescriptor {
  if (config.issues.length > 0) {
    return {
      state: 'invalid',
      labelKey: 'connection.invalid',
      hintKey: 'connection.invalidHint',
      hasBaseUrl: config.baseUrl !== null,
    }
  }
  if (config.baseUrl === null) {
    return {
      state: 'not-configured',
      labelKey: 'connection.notConfigured',
      hintKey: 'connection.notConfiguredHint',
      hasBaseUrl: false,
    }
  }
  return {
    state: 'configured',
    labelKey: 'connection.configured',
    hintKey: 'connection.configuredHint',
    hasBaseUrl: true,
  }
}

export function useConnectionState(): { connection: ComputedRef<ConnectionDescriptor> } {
  const connection = computed(() => describeConnection(apiEnv))
  return { connection }
}
