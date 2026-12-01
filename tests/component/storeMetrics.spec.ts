import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import StoreMetricsCard from '@/modules/dashboard/StoreMetricsCard.vue'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

function mountCard(reader: (storeId: string) => Promise<unknown>, permissions?: readonly string[]): void {
  wrapper = mount(StoreMetricsCard, {
    props: { reader: async (storeId: string) => reader(storeId) },
    global: {
      plugins: [
        seedSession(undefined, permissions),
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        [PrimeVue, { ripple: false, theme: { preset: Aura } }],
      ],
    },
  })
}

const summaryBody = {
  data: {
    scope: { type: 'store', key: '01store' },
    range: { from: null, to: null, filtered: false },
    sections: {
      customers: { count: 7, available: true, active_now: 5 },
      conversations: { count: 12, available: true, open_now: 3 },
      messages: { count: 44, available: true },
      orders: { count: 9, available: true },
      notifications: { count: 2, available: true },
    },
    service: { average_first_response_seconds: 37, available: true },
    staff: [{ user_id: '01user', name: 'Local Agent', conversations: 4, closed: 2 }],
    generated_at: '2026-12-01T10:57:18+00:00',
  },
}

describe('dashboard store metrics', () => {
  it('renders the figures the backend computed, with no local arithmetic', async () => {
    mountCard(async () => summaryBody)
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="metrics-grid"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="metric-customers"]').text()).toContain('7')
    expect(wrapper?.get('[data-testid="metric-customers"]').text()).toContain('5')
    expect(wrapper?.get('[data-testid="metric-conversations"]').text()).toContain('12')
    expect(wrapper?.get('[data-testid="metric-messages"]').text()).toContain('44')
    expect(wrapper?.get('[data-testid="metric-orders"]').text()).toContain('9')
    expect(wrapper?.get('[data-testid="metric-first-response"]').text()).toContain('37')
    expect(wrapper?.get('[data-testid="metrics-range"]').text()).toContain(ar['dashboard.metrics.rangeAll'])
  })

  it('shows an explicit failure with a retry instead of zeros when the summary fails', async () => {
    mountCard(async () => {
      throw new Error('boom')
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="metrics-error"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="metrics-error"]').text()).toContain(ar['dashboard.metrics.failed'])
    expect(wrapper?.find('[data-testid="metrics-grid"]').exists()).toBe(false)
  })

  it('renders a dash for a metric the backend did not report', async () => {
    mountCard(async () => ({
      data: {
        sections: { customers: { count: 0 }, conversations: { count: 0 }, messages: { count: 0 }, orders: { count: 0 }, notifications: { count: 0 } },
        service: {},
      },
    }))
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="metric-first-response"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="metric-first-response"]').text()).toContain('—')
  })
})
