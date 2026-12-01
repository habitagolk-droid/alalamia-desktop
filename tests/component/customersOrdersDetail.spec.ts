import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import CustomersPage from '@/modules/customers/CustomersPage.vue'
import OrdersPage from '@/modules/orders/OrdersPage.vue'
import type { Plugin } from 'vue'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

function plugins(pinia: ReturnType<typeof seedSession>): Array<Plugin | [Plugin, ...unknown[]]> {
  return [
    pinia,
    [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
    [PrimeVue, { ripple: false, theme: { preset: Aura } }],
  ]
}

const customerDetail = {
  data: {
    id: '01cust',
    name: 'Mohammed Ali',
    phone: '+966500000003',
    email: 'mohammed@example.invalid',
    status: 'active',
    notes: 'VIP',
    consents: [
      { channel: 'email', status: 'not_recorded', updated_at: null },
      { channel: 'sms', status: 'granted', updated_at: '2026-12-01T10:00:00+00:00' },
    ],
    groups: [{ id: '01group', name: 'Retail', type: 'static' }],
    conversations: [
      { id: '01conv', status: 'open', channel: 'web', last_message_at: '2026-12-01T10:57:18+00:00' },
    ],
  },
}

describe('customers detail', () => {
  it('shows contact data, consents, groups and related conversations from the backend', async () => {
    wrapper = mount(CustomersPage, {
      props: {
        reader: {
          list: async () => ({
            data: [{ id: '01cust', name: 'Mohammed Ali', phone: '+966500000003', email: 'mohammed@example.invalid', status: 'active' }],
            meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
          }),
        },
        detailReader: async () => customerDetail,
      },
      global: { plugins: plugins(seedSession()) },
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="customers-table"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="customer-detail-empty"]').text()).toBe(ar['customers.detail.empty'])

    await wrapper!.get('[data-testid="row-open-01cust"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="customer-detail-name"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="customer-detail-name"]').text()).toBe('Mohammed Ali')
    expect(wrapper?.get('[data-testid="customer-detail-notes"]').text()).toBe('VIP')
    expect(wrapper?.get('[data-testid="customer-detail-consents"]').text()).toContain('granted')
    expect(wrapper?.get('[data-testid="customer-detail-conversations"]').text()).toContain('open')
    expect(wrapper?.get('[data-testid="customer-orders-unsupported"]').text()).toBe(
      ar['customers.detail.ordersUnsupported'],
    )
    // No order table may be invented inside the customer pane.
    expect(wrapper?.get('[data-testid="customer-detail"]').findAll('[data-testid="orders-table"]')).toHaveLength(0)
  })

  it('reports a failed detail load instead of showing stale or invented data', async () => {
    wrapper = mount(CustomersPage, {
      props: {
        reader: {
          list: async () => ({
            data: [{ id: '01cust', name: 'Mohammed Ali', phone: null, email: null, status: 'active' }],
            meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
          }),
        },
        detailReader: async () => {
          throw new Error('forbidden')
        },
      },
      global: { plugins: plugins(seedSession()) },
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="customers-table"]').exists()).toBe(true))
    await wrapper!.get('[data-testid="row-open-01cust"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="customer-detail-failed"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="customer-detail-failed"]').text()).toBe(ar['customers.detail.failed'])
  })
})

describe('order detail', () => {
  it('renders the order and its line items from the backend', async () => {
    wrapper = mount(OrdersPage, {
      props: {
        reader: {
          list: async () => ({
            data: [{ id: '01order', number: 'ORD-1001', status: 'pending', total: '249.00', currency: 'SAR', placed_at: '2026-12-01T10:00:00+00:00' }],
            meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
          }),
        },
        detailReader: async () => ({
          data: {
            id: '01order',
            number: 'ORD-1001',
            status: 'pending',
            total: '249.00',
            currency: 'SAR',
            customer_id: '01cust',
            placed_at: '2026-12-01T10:00:00+00:00',
            notes: null,
            items: [{ id: '01item', name: 'عباية', quantity: 1, unit_price: '249.00', line_total: '249.00' }],
          },
        }),
      },
      global: { plugins: plugins(seedSession()) },
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="orders-table"]').exists()).toBe(true))
    await wrapper!.get('[data-testid="row-open-01order"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="order-detail-number"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="order-detail-number"]').text()).toBe('ORD-1001')
    expect(wrapper?.get('[data-testid="order-detail-items"]').text()).toContain('عباية')
    expect(wrapper?.get('[data-testid="order-detail-items"]').text()).toContain('249.00')
  })
})
