import { DEFAULT_TIMEOUT_MS } from '@/api/config'
import type { FetchLike } from '@/api/transport'

/**
 * Outcomes of a real connection attempt. Each one maps to a distinct, actionable message; the
 * wizard never reports success without one of `ok` outcomes.
 */
export type ProbeOutcome =
  | 'ok'
  | 'unauthorized'
  | 'not-platform-core'
  | 'http-error'
  | 'server-error'
  | 'unreachable'
  | 'timeout'
  | 'offline'

export interface ConnectionProbe {
  outcome: ProbeOutcome
  ok: boolean
  status: number | null
  apiVersion: string | null
  latencyMs: number
  /** Backend or transport message, already free of credentials. */
  detail: string | null
}

export interface ProbeOptions {
  apiBaseUrl: string
  timeoutMs?: number
  fetchImpl?: FetchLike
  online?: boolean
  now?: () => number
}

const PROBE_PATH = '/v1/auth/me'

export function probeEndpoint(apiBaseUrl: string): string {
  return `${apiBaseUrl.replace(/\/+$/, '')}${PROBE_PATH}`
}

function isJson(contentType: string | null): boolean {
  return contentType !== null && contentType.toLowerCase().includes('json')
}

function messageOf(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null
  const record = body as Record<string, unknown>
  if (typeof record.message === 'string' && record.message.length > 0) return record.message
  const error = record.error
  if (typeof error === 'object' && error !== null && typeof (error as Record<string, unknown>).message === 'string') {
    return String((error as Record<string, unknown>).message)
  }
  return null
}

/**
 * Probes the contract surface the app actually needs: `/v1/auth/me`.
 *
 * An unauthenticated 401 in JSON is a *successful* probe — it proves a platform-core API v1 is
 * reachable and its authentication layer answers. A 404, an HTML page or a redirect to a
 * marketing site is reported as "not platform-core" rather than a vague failure.
 */
export async function probeBackend(options: ProbeOptions): Promise<ConnectionProbe> {
  const now = options.now ?? (() => Date.now())
  const startedAt = now()
  const finish = (partial: Omit<ConnectionProbe, 'latencyMs' | 'apiVersion'> & { apiVersion?: string | null }): ConnectionProbe => ({
    apiVersion: partial.apiVersion ?? null,
    latencyMs: Math.max(0, now() - startedAt),
    ...partial,
  })

  if (options.online === false) {
    return finish({ outcome: 'offline', ok: false, status: null, detail: null })
  }

  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init))
  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetchImpl(probeEndpoint(options.apiBaseUrl), {
      method: 'GET',
      headers: { accept: 'application/json', 'x-client-mode': 'desktop' },
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type')
    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      body = null
    }

    if (response.status === 401 || response.status === 403) {
      if (!isJson(contentType)) {
        return finish({ outcome: 'not-platform-core', ok: false, status: response.status, detail: null })
      }
      return finish({ outcome: 'unauthorized', ok: true, status: response.status, apiVersion: 'v1', detail: messageOf(body) })
    }
    if (response.status >= 200 && response.status < 300) {
      return finish({ outcome: 'ok', ok: true, status: response.status, apiVersion: 'v1', detail: messageOf(body) })
    }
    if (response.status === 404 || response.status === 405) {
      return finish({ outcome: 'not-platform-core', ok: false, status: response.status, detail: null })
    }
    if (response.status >= 500) {
      return finish({ outcome: 'server-error', ok: false, status: response.status, detail: messageOf(body) })
    }
    return finish({ outcome: 'http-error', ok: false, status: response.status, detail: messageOf(body) })
  } catch {
    if (timedOut) return finish({ outcome: 'timeout', ok: false, status: null, detail: null })
    return finish({ outcome: 'unreachable', ok: false, status: null, detail: null })
  } finally {
    clearTimeout(timer)
  }
}
