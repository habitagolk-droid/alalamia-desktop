import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { ApiError } from '@/api/errors'
import { createMockTransport } from '@/api/testing/mockTransport'
import { createLogger, createSilentLogger } from '@/lib/logger'
import type { ApiRequest, ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid/v1'

function captureTransport(captured: ApiRequest[]): ApiTransport {
  return async (request) => {
    captured.push(request)
    return { status: 200, data: { ok: true }, headers: {} }
  }
}

describe('ApiClient', () => {
  it('sends no real request and resolves mock data', async () => {
    const seen: string[] = []
    const client = new ApiClient({
      baseUrl: BASE_URL,
      transport: createMockTransport([{ method: 'GET', path: '/orders', body: { items: [] } }], {
        baseUrl: BASE_URL,
        onRequest: (url) => seen.push(url),
      }),
      logger: createSilentLogger(),
    })

    const data = await client.request<{ items: unknown[] }>({
      method: 'GET',
      path: '/orders',
      query: { page: 2, search: 'test' },
    })

    expect(data).toEqual({ items: [] })
    expect(seen).toHaveLength(1)
    expect(seen[0]).toContain('/v1/orders')
    expect(seen[0]).toContain('page=2')
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })

  it('merges default headers with per-request headers', async () => {
    const captured: ApiRequest[] = []
    const client = new ApiClient({
      baseUrl: BASE_URL,
      transport: captureTransport(captured),
      logger: createSilentLogger(),
      defaultHeaders: { 'x-app': 'alalamia-desktop' },
    })

    await client.request({ method: 'GET', path: '/orders', headers: { 'x-request': 'abc' } })

    expect(captured[0]?.headers).toEqual({ 'x-app': 'alalamia-desktop', 'x-request': 'abc' })
  })

  it('normalises an HTTP error response', async () => {
    const client = new ApiClient({
      baseUrl: BASE_URL,
      transport: createMockTransport([{ method: 'GET', path: '/orders', status: 500 }], { baseUrl: BASE_URL }),
      logger: createSilentLogger(),
    })

    await expect(client.request({ method: 'GET', path: '/orders' })).rejects.toMatchObject({
      kind: 'http',
      status: 500,
    })
  })

  it('normalises network and parse failures', async () => {
    const networkClient = new ApiClient({
      baseUrl: BASE_URL,
      transport: () => Promise.reject(new TypeError('Failed to fetch')),
      logger: createSilentLogger(),
    })
    await expect(networkClient.request({ method: 'GET', path: '/orders' })).rejects.toMatchObject({
      kind: 'network',
    })

    const parseClient = new ApiClient({
      baseUrl: BASE_URL,
      transport: () => Promise.reject(new SyntaxError('Unexpected token <')),
      logger: createSilentLogger(),
    })
    await expect(parseClient.request({ method: 'GET', path: '/orders' })).rejects.toMatchObject({
      kind: 'parse',
    })
  })

  it('refuses to call the transport when no base URL is configured', async () => {
    const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
    const client = new ApiClient({ baseUrl: null, transport, logger: createSilentLogger() })

    await expect(client.request({ method: 'GET', path: '/orders' })).rejects.toMatchObject({
      kind: 'not-configured',
    })
    expect(transport).not.toHaveBeenCalled()
  })

  it('rejects with a timeout error when the request outlives the deadline', async () => {
    vi.useFakeTimers()
    try {
      const client = new ApiClient({
        baseUrl: BASE_URL,
        transport: createMockTransport([{ method: 'GET', path: '/orders', hang: true }], { baseUrl: BASE_URL }),
        logger: createSilentLogger(),
      })

      const pending = client.request({ method: 'GET', path: '/orders', timeoutMs: 1000 })
      const assertion = expect(pending).rejects.toMatchObject({ kind: 'timeout' })

      await vi.advanceTimersByTimeAsync(1000)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })

  it('rejects with an aborted error when the caller cancels the request', async () => {
    const client = new ApiClient({
      baseUrl: BASE_URL,
      transport: createMockTransport([{ method: 'GET', path: '/orders', hang: true }], { baseUrl: BASE_URL }),
      logger: createSilentLogger(),
    })

    const controller = new AbortController()
    const pending = client.request({ method: 'GET', path: '/orders', signal: controller.signal })
    controller.abort()

    await expect(pending).rejects.toMatchObject({ kind: 'aborted' })
    await expect(pending).rejects.toBeInstanceOf(ApiError)
  })

  it('never logs bodies, headers, tokens or query values', async () => {
    const entries: unknown[] = []
    const logger = createLogger({ level: 'debug', sink: (_level, _message, meta) => entries.push(meta) })

    const client = new ApiClient({
      baseUrl: BASE_URL,
      transport: createMockTransport([{ method: 'POST', path: '/orders', status: 201 }], { baseUrl: BASE_URL }),
      logger,
      defaultHeaders: { authorization: 'Bearer super-secret-token' },
    })

    await client.request({
      method: 'POST',
      path: '/orders',
      query: { token: 'query-secret', search: 'private-term' },
      body: { password: 'hunter2', note: 'internal' },
    })

    const serialized = JSON.stringify(entries)
    expect(serialized).not.toContain('super-secret-token')
    expect(serialized).not.toContain('query-secret')
    expect(serialized).not.toContain('private-term')
    expect(serialized).not.toContain('hunter2')
    expect(serialized).not.toContain('internal')
  })
})
