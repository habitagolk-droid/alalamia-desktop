import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import type { Plugin } from 'vue'
import ReportsPage from '@/modules/reports/ReportsPage.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

function mountPage(reader: (storeId: string, signal?: AbortSignal) => Promise<unknown>): void {
  const plugins: Array<Plugin | [Plugin, ...unknown[]]> = [
    seedSession(),
    [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
    [PrimeVue, { ripple: false, theme: { preset: Aura } }],
  ]
  wrapper = mount(ReportsPage, { props: { reader }, global: { plugins } })
}

describe('reports summary', () => {
  it('renders server-computed totals and staff activity', async () => {
    mountPage(async () => ({
      data: {
        sections: {
          customers: { count: 7, active_now: 5 },
          conversations: { count: 12, open_now: 3 },
          messages: { count: 44 },
          orders: { count: 9 },
          notifications: { count: 2 },
        },
        service: { average_first_response_seconds: 37 },
        staff: [{ user_id: '01user', name: 'Local Agent', conversations: 4, closed: 2 }],
        generated_at: '2026-12-01T10:57:18+00:00',
      },
    }))
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="reports-metrics"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="report-customers"]').text()).toBe('7')
    expect(wrapper?.get('[data-testid="report-conversations"]').text()).toBe('12')
    expect(wrapper?.get('[data-testid="report-messages"]').text()).toBe('44')
    expect(wrapper?.get('[data-testid="report-orders"]').text()).toBe('9')
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="reports-staff-table"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="reports-staff-table"]').text()).toContain('Local Agent')
    expect(wrapper?.get('[data-testid="reports-export-unsupported"]').text()).toBe(ar['reports.summary.exportUnsupported'])
  })

  it('keeps the readiness panel so unimplemented report exports are visible', async () => {
    mountPage(async () => ({ data: { sections: {} } }))
    await flushPromises()

    expect(wrapper?.findComponent(OperationsReadinessPanel).exists()).toBe(true)
  })
})
