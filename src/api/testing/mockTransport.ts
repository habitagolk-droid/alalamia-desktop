import type { ApiResponse, ApiTransport } from '@/api/types'

export interface MockRoute {
  method: string
  /** Path suffix matched against the request URL path (query string ignored). */
  path: string
  status?: number
  body?: unknown
  delayMs?: number
  /** When true the route never resolves on its own; only the request signal can settle it. */
  hang?: boolean
}

export interface MockTransportOptions {
  /** Fails the assertion path: any request that matches no route is rejected. */
  baseUrl?: string
  onRequest?: (url: string, method: string) => void
}

/**
 * Test-only transport. It never performs I/O: every response is produced locally from
 * the declared routes, so production data can never be requested by the test suite.
 */
export function createMockTransport(routes: readonly MockRoute[], options: MockTransportOptions = {}): ApiTransport {
  const baseUrl = options.baseUrl ?? 'https://mock.alalamia.invalid'

  return async (request) => {
    options.onRequest?.(request.path, request.method)
    const url = new URL(request.path)
    const route = routes.find((candidate) => {
      if (candidate.method !== request.method) return false
      return url.pathname === `${new URL(baseUrl).pathname}${candidate.path}`.replace(/\/+$/, '')
    })

    if (!route) {
      throw new Error(`No mock route for ${request.method} ${url.pathname}`)
    }

    if (route.hang) {
      await new Promise<never>((_resolve, reject) => {
        const abort = (): void => reject(abortError())
        if (request.signal?.aborted) abort()
        else request.signal?.addEventListener('abort', abort, { once: true })
      })
    }

    if (route.delayMs && route.delayMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, route.delayMs))
    }

    const response: ApiResponse<unknown> = {
      status: route.status ?? 200,
      data: route.body ?? null,
      headers: { 'content-type': 'application/json' },
    }
    return response
  }
}

function abortError(): Error {
  const error = new Error('Mock request aborted')
  error.name = 'AbortError'
  return error
}
