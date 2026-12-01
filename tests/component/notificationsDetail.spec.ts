import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import type { Plugin } from 'vue'
import MarketingPage from '@/modules/marketing/MarketingPage.vue'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('notification detail', () => {
  it('opens the backend record and states that per-user read state is unsupported', async () => {
    const plugins: Array<Plugin | [Plugin, ...unknown[]]> = [
      seedSession(),
      [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
      [PrimeVue, { ripple: false, theme: { preset: Aura } }],
    ]

    wrapper = mount(MarketingPage, {
      props: {
        reader: async () => ({
          data: [{ id: '01note', subject: 'Order shipped', channel: 'email', status: 'sent', dispatched_at: '2026-12-01T10:57:18+00:00' }],
          meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
        }),
        detailReader: async () => ({
          data: {
            id: '01note',
            subject: 'Order shipped',
            channel: 'email',
            status: 'sent',
            dispatched_at: '2026-12-01T10:57:18+00:00',
            body: 'طلبك في الطريق',
            deliveries_count: 2,
          },
        }),
      },
      global: { plugins },
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="row-open-01note"]').exists()).toBe(true))
    await wrapper!.get('[data-testid="row-open-01note"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(document.querySelector('[data-testid="notification-detail-subject"]')).not.toBeNull())
    expect(document.body.textContent).toContain('طلبك في الطريق')
    expect(document.body.textContent).toContain(ar['notifications.detail.readUnsupported'])
  })
})
