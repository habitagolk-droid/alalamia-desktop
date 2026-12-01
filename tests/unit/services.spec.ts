import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import { parseListEnvelope } from '@/api/envelope'
import { createDomainServices } from '@/services'
import { createSilentLogger } from '@/lib/logger'
import { toCustomerRow } from '@/modules/shared/models'
import type { ApiRequest, ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid'
const STORE = '01store'

function buildClient(transport: ApiTransport): ApiClient {
  return new ApiClient({ baseUrl: BASE_URL, transport, logger: createSilentLogger() })
}

describe('contract registry', () => {
  it('registers only versioned business routes, each with a named source', () => {
    const entries = Object.entries(VERIFIED_CONTRACTS)
    expect(entries.length).toBeGreaterThan(0)
    for (const [key, contract] of entries) {
      expect(contract, key).toBeDefined()
      expect(contract?.path.startsWith('/v1/'), key).toBe(true)
      expect(contract?.path).not.toContain('*')
      expect((contract?.source ?? '').length, key).toBeGreaterThan(0)
    }
  })

  it('keeps the refresh exchange out of the page-level registry', () => {
    expect(VERIFIED_CONTRACTS).not.toHaveProperty('auth.refresh')
  })
})

describe('domain services against registered contracts', () => {
  it('builds store-scoped paths and query strings from the contract', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: { data: [], meta: {} }, headers: {} }
    }

    const services = createDomainServices(buildClient(transport))

    await services.customers.list(STORE, { query: { search: 'أحمد' } })
    expect(captured[0]?.method).toBe('GET')
    expect(captured[0]?.path).toBe(
      `${BASE_URL}/v1/business/stores/${STORE}/customers?search=${encodeURIComponent('أحمد')}`,
    )

    await services.conversations.reply('01conv', 'مرحباً', { storeId: STORE })
    expect(captured[1]?.method).toBe('POST')
    expect(captured[1]?.path).toBe(`${BASE_URL}/v1/business/stores/${STORE}/conversations/01conv/messages`)
    expect(captured[1]?.body).toEqual({ body: 'مرحباً' })

    await services.conversations.assign('01conv', '01user', { storeId: STORE })
    expect(captured[2]?.path).toBe(`${BASE_URL}/v1/business/stores/${STORE}/conversations/01conv/handoff`)
    expect(captured[2]?.body).toEqual({ user_id: '01user' })
  })

  it('fails before the network when an operation has no registered contract', async () => {
    const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
    const empty: ContractRegistry = {}
    const services = createDomainServices(buildClient(transport), empty)

    await expect(services.customers.list(STORE)).rejects.toMatchObject({ kind: 'contract' })
    expect(transport).not.toHaveBeenCalled()
  })

  it('rejects when a required path parameter is empty', async () => {
    const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
    const services = createDomainServices(buildClient(transport))

    await expect(services.conversations.detail('', { storeId: STORE })).rejects.toMatchObject({
      kind: 'contract',
    })
    expect(transport).not.toHaveBeenCalled()
  })
})

describe('envelope parsing', () => {
  it('reads rows and pagination from a real business envelope', () => {
    const body = {
      data: [
        {
          id: '01cust',
          name: 'أحمد العتيبي',
          phone: '+966500000001',
          email: 'ahmed@example.invalid',
          status: 'active',
          created_at: '2026-12-01T10:57:18+00:00',
          updated_at: '2026-12-01T10:57:18+00:00',
        },
      ],
      meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
    }

    const parsed = parseListEnvelope(body, toCustomerRow)

    expect(parsed.items).toHaveLength(1)
    expect(parsed.items[0]).toMatchObject({ name: 'أحمد العتيبي', phone: '+966500000001' })
    expect(parsed.meta).toEqual({ currentPage: 1, perPage: 25, total: 1, lastPage: 1 })
  })

  it('throws a parse error instead of returning an empty list for a wrong shape', () => {
    expect(() => parseListEnvelope({ items: [] }, toCustomerRow)).toThrowError(/data/)
  })
})
