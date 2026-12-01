import { computed, type ComputedRef } from 'vue'
import { buildApiEnv, type ApiEnvConfig } from '@/api'
import { useAppLifecycleStore } from '@/app/lifecycle'
import { useSessionStore } from '@/stores/session'
import type { MessageKey } from '@/locales'

export type ConnectionState = 'not-configured' | 'invalid' | 'configured' | 'verified'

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

const VERIFIED: ConnectionDescriptor = {
  state: 'verified',
  labelKey: 'connection.verified',
  hintKey: 'connection.verifiedHint',
  hasBaseUrl: true,
}

/**
 * Live connection descriptor. It reads the lifecycle store rather than the build-time env, so the
 * badge flips as soon as the wizard saves a new backend instead of on the next reload. A signed-in
 * session means the backend answered with live data, so the badge reports that rather than staying
 * at "configured — unverified" while the app is streaming requests.
 */
export function useConnectionState(): { connection: ComputedRef<ConnectionDescriptor> } {
  const lifecycle = useAppLifecycleStore()
  const session = useSessionStore()
  const connection = computed(() => {
    const descriptor = lifecycle.isConfigured
      ? describeConnection({
          baseUrl: lifecycle.settings.apiBaseUrl,
          timeoutMs: lifecycle.settings.timeoutMs,
          issues: [],
        })
      : describeConnection(buildApiEnv)
    if (descriptor.state === 'configured' && session.isAuthenticated) return VERIFIED
    return descriptor
  })
  return { connection }
}
