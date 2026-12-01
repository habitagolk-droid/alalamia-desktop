import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import { ApiError } from '@/api/errors'
import OrdersPage from '@/modules/orders/OrdersPage.vue'
import type { OrdersReader } from '@/modules/orders/useOrdersResource'
import { useSessionStore } from '@/stores/session'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const envelope = (rows: unknown[]) => ({ data: rows, meta: { current_page: 1, per_page: 25, total: rows.length, last_page: 1 } })

async function mountOrders(reader: OrdersReader, seed = true): Promise<Pinia> {
  const pinia = seed ? seedSession() : createPinia()
  wrapper = mount(OrdersPage, {
    props: { reader },
    global: {
      plugins: [
        pinia,
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        [PrimeVue, { ripple: false, theme: { preset: Aura } }],
      ],
    },
  })
  await flushPromises()
  return pinia
}

describe('orders workspace', () => {
  it('renders the records returned by the backend envelope', async () => {
    await mountOrders({ list: async () => envelope([
      { id: '01o', number: 'ORD-1001', status: 'pending', currency: 'SAR', total: '249.00', placed_at: '2026-12-01T10:57:18+00:00' },
    ]) })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="orders-table"]').exists()).toBe(true))
    expect(wrapper?.text()).toContain('ORD-1001')
    expect(wrapper?.get('[data-testid="orders-count"]').text()).toContain('1 / 1')
  })

  it('shows the module empty state for an empty collection', async () => {
    await mountOrders({ list: async () => envelope([]) })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="empty-state"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="empty-state-body"]').text()).toBe(ar['empty.orders'])
  })

  it('moves the session to expired when the backend answers 401', async () => {
    const pinia = await mountOrders({
      list: async () => {
        throw new ApiError({ kind: 'http', status: 401, message: 'unauthorized' })
      },
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    expect(useSessionStore(pinia).status).toBe('expired')
    expect(wrapper?.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('shows a non-retryable error state for malformed responses', async () => {
    await mountOrders({
      list: async () => {
        throw new ApiError({ kind: 'parse', message: 'invalid json' })
      },
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-error"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="resource-error-detail"]').text()).toBe('invalid json')
    expect(wrapper?.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('uses a replaced reader on the next refresh', async () => {
    const first = vi.fn(async () => envelope([{ id: '01a', number: 'ORD-1' }]))
    const second = vi.fn(async () => envelope([{ id: '01a', number: 'ORD-1' }, { id: '01b', number: 'ORD-2' }]))

    await mountOrders({ list: first })
    await vi.waitFor(() => expect(wrapper?.text()).toContain('ORD-1'))

    await wrapper?.setProps({ reader: { list: second } })
    await wrapper?.get('[data-testid="orders-refresh"]').trigger('click')

    await vi.waitFor(() => expect(wrapper?.text()).toContain('ORD-2'))
    expect(second).toHaveBeenCalled()
  })

  it('never queries the network without an active store', async () => {
    const reader = vi.fn(async () => envelope([]))
    await mountOrders({ list: reader }, false)

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    expect(reader).not.toHaveBeenCalled()
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })
})
