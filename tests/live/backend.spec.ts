// @vitest-environment node
/**
 * Live integration check against a running platform-core backend.
 *
 * It is skipped unless `LIVE_API_BASE_URL` and `LIVE_EMAIL`/`LIVE_PASSWORD` are set, so CI stays
 * hermetic by default. When enabled it drives the production client stack (ApiClient → services →
 * parsers), so a contract drift fails here the same way it would fail in the desktop app.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { createFetchTransport, type FetchLike } from '@/api/transport'
import { createAuthService } from '@/auth/authService'
import { createMemoryVault } from '@/auth/sessionVault'
import { SessionService } from '@/auth/sessionService'
import { getAccessToken } from '@/auth/tokenHolder'
import { createDomainServices, type DomainServices } from '@/services'
import { createSilentLogger } from '@/lib/logger'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import {
  toConversationRow,
  toCustomerDetail,
  toCustomerRow,
  toMemberRow,
  toNotificationDetail,
  toNotificationRow,
  toOrderDetail,
  toOrderRow,
  toStoreSummary,
} from '@/modules/shared/models'

// Captured at import time, before the shared setup swaps `globalThis.fetch` for a blocking stub.
const realFetch = globalThis.fetch.bind(globalThis) as FetchLike

const baseUrl = process.env.LIVE_API_BASE_URL ?? ''
const email = process.env.LIVE_EMAIL ?? ''
const password = process.env.LIVE_PASSWORD ?? ''
const enabled = baseUrl.length > 0 && email.length > 0 && password.length > 0

const describeLive = enabled ? describe : describe.skip

/** Condensed conversation detail parse: the write flow only asserts status and priority. */
function toConversationState(record: Record<string, unknown>): { status: string; priority: string } {
  return {
    status: typeof record.status === 'string' ? record.status : '',
    priority: typeof record.priority === 'string' ? record.priority : '',
  }
}

describeLive('live platform-core integration', () => {
  let services: DomainServices
  let storeId = ''

  beforeAll(async () => {
    vi.unstubAllGlobals()
    const client = new ApiClient({
      baseUrl,
      transport: createFetchTransport(realFetch),
      logger: createSilentLogger(),
      defaultHeaders: { accept: 'application/json' },
      tokenProvider: getAccessToken,
    })
    const session = new SessionService(createAuthService(client), createMemoryVault())
    const established = await session.signIn(email, password)
    services = createDomainServices(client)
    expect(established.grants.stores.length).toBeGreaterThan(0)
    storeId = established.grants.stores[0]!.id
  })

  it('lists customers through the production parser', async () => {
    const body = await services.customers.list<unknown>(storeId)
    const list = parseListEnvelope(body, toCustomerRow)
    expect(list.meta.total).toBeGreaterThanOrEqual(list.items.length)
    if (list.items.length > 0) {
      expect(list.items[0]!.id.length).toBeGreaterThan(0)
    }
  })

  it('reads a customer detail with consents, groups and conversations', async () => {
    const list = parseListEnvelope(await services.customers.list<unknown>(storeId), toCustomerRow)
    expect(list.items.length).toBeGreaterThan(0)
    const detail = parseDataEnvelope(
      await services.customers.detail<unknown>(storeId, list.items[0]!.id),
      toCustomerDetail,
    )
    expect(detail.id).toBe(list.items[0]!.id)
    expect(Array.isArray(detail.consents)).toBe(true)
    expect(Array.isArray(detail.groups)).toBe(true)
    expect(Array.isArray(detail.conversations)).toBe(true)
  })

  it('reads orders and one order with its line items', async () => {
    const list = parseListEnvelope(await services.orders.list<unknown>(storeId), toOrderRow)
    expect(list.items.length).toBeGreaterThan(0)
    const detail = parseDataEnvelope(
      await services.orders.detail<unknown>(storeId, list.items[0]!.id),
      toOrderDetail,
    )
    expect(detail.number).toBe(list.items[0]!.number)
    expect(Array.isArray(detail.items)).toBe(true)
  })

  it('reads the store summary with server-computed sections', async () => {
    const summary = parseDataEnvelope(await services.reports.summary<unknown>(storeId), toStoreSummary)
    expect(summary.customers).toBeGreaterThan(0)
    expect(Array.isArray(summary.staff)).toBe(true)
  })

  it('reads notifications and a notification detail', async () => {
    const list = parseListEnvelope(await services.notifications.list<unknown>(storeId), toNotificationRow)
    if (list.items.length === 0) return
    const detail = parseDataEnvelope(
      await services.notifications.detail<unknown>(storeId, list.items[0]!.id),
      toNotificationDetail,
    )
    expect(detail.id).toBe(list.items[0]!.id)
    expect(detail.deliveriesCount).toBeGreaterThanOrEqual(0)
  })

  it('applies conversation priority, close and reopen, then restores the record', async () => {
    const list = parseListEnvelope(
      await services.conversations.list<unknown>({ storeId, query: { status: 'open' } }),
      toConversationRow,
    )
    if (list.items.length === 0) return
    const target = list.items[0]!
    const before = target.priority

    await services.conversations.setPriority(target.id, 'high', { storeId })
    const raised = parseDataEnvelope(
      await services.conversations.detail<unknown>(target.id, { storeId }),
      toConversationState,
    )
    expect(raised.priority).toBe('high')

    await services.conversations.close(target.id, { storeId })
    const closed = parseDataEnvelope(
      await services.conversations.detail<unknown>(target.id, { storeId }),
      toConversationState,
    )
    expect(closed.status).toBe('closed')

    await services.conversations.reopen(target.id, { storeId })
    const reopened = parseDataEnvelope(
      await services.conversations.detail<unknown>(target.id, { storeId }),
      toConversationState,
    )
    expect(reopened.status).not.toBe('closed')

    await services.conversations.setPriority(target.id, before, { storeId })
  })

  it('reads the store integration status used by the operations panel', async () => {
    const status = await services.integrations.status<{ data?: Record<string, unknown> }>(storeId)
    expect(status).toBeTypeOf('object')
    expect(JSON.stringify(status).length).toBeGreaterThan(1)
  })

  it('lists the store directory and members', async () => {
    const stores = parseListEnvelope(await services.directory.stores<unknown>(), (record) => ({
      id: String(record.id),
      name: String(record.name),
      slug: String(record.slug),
    }))
    expect(stores.items.some((store) => store.id === storeId)).toBe(true)

    const members = parseListEnvelope(await services.directory.members<unknown>(storeId), toMemberRow)
    expect(members.items.length).toBeGreaterThan(0)
    expect(Array.isArray(members.items[0]!.roles)).toBe(true)
  })
})
