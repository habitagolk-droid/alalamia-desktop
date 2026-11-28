import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import { createDomainServices } from '@/services'
import { createSilentLogger } from '@/lib/logger'
import type { ApiRequest, ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid/v1'

function buildClient(transport: ApiTransport): ApiClient {
  return new ApiClient({ baseUrl: BASE_URL, transport, logger: createSilentLogger() })
}

describe('contract registry', () => {
  it('contains no guessed endpoints', () => {
    expect(Object.keys(VERIFIED_CONTRACTS)).toHaveLength(0)
  })
})

describe('domain services without verified contracts', () => {
  const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
  const services = createDomainServices(buildClient(transport))

  it('fails safely instead of inventing endpoints', async () => {
    await expect(services.orders.list()).rejects.toMatchObject({ kind: 'contract' })
    await expect(services.products.list()).rejects.toMatchObject({ kind: 'contract' })
    await expect(services.customers.list()).rejects.toMatchObject({ kind: 'contract' })
    await expect(services.conversations.list()).rejects.toMatchObject({ kind: 'contract' })
    expect(transport).not.toHaveBeenCalled()
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })
})

describe('domain services with an explicitly provided contract', () => {
  const contracts: ContractRegistry = {
    'orders.list': { method: 'GET', path: '/orders' },
    'orders.detail': { method: 'GET', path: '/orders/{id}' },
    'conversations.messages': { method: 'GET', path: '/conversations/{conversationId}/messages' },
  }

  it('builds the request from the registered contract only', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: { items: [] }, headers: {} }
    }

    const services = createDomainServices(buildClient(transport), contracts)

    await services.orders.list({ query: { page: 1 } })
    expect(captured[0]?.method).toBe('GET')
    expect(captured[0]?.path).toBe(`${BASE_URL}/orders?page=1`)

    await services.orders.detail('A-15')
    expect(captured[1]?.path).toBe(`${BASE_URL}/orders/A-15`)

    await services.conversations.messages('c 1')
    expect(captured[2]?.path).toBe(`${BASE_URL}/conversations/c%201/messages`)
  })

  it('rejects when a path parameter is missing', async () => {
    const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
    const services = createDomainServices(buildClient(transport), contracts)

    await expect(services.conversations.messages('')).rejects.toMatchObject({ kind: 'contract' })
    expect(transport).not.toHaveBeenCalled()
  })
})
