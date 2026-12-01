import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import DevicesPage from '@/modules/devices/DevicesPage.vue'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

const PLATFORM_PERMISSIONS = ['platform.devices.read', 'platform.devices.manage'] as const

/** PrimeVue dialogs teleport to <body>, so their content is queried from the document. */
const inDialog = (testId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const envelope = (rows: unknown[]) => ({
  data: rows,
  meta: { current_page: 1, per_page: 25, total: rows.length, last_page: 1 },
})

const device = {
  id: '01device',
  tenant_id: '01tenant',
  display_name: 'Reception PC',
  status: 'active',
  created_at: '2026-12-01T09:00:00+00:00',
  applications: [
    { id: '01app', application_key: 'shop.alalamia.desktop', platform: 'windows', architecture: 'x64', status: 'active' },
  ],
}

const detail = {
  ...device,
  authorizations: [{ id: '01auth', status: 'active', expires_at: null }],
}

async function mountDevices(props: Record<string, unknown>): Promise<void> {
  const pinia = seedSession(createPinia(), PLATFORM_PERMISSIONS)
  wrapper = mount(DevicesPage, {
    props,
    global: {
      plugins: [
        pinia,
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        [PrimeVue, { ripple: false, theme: { preset: Aura } }],
      ],
    },
  })
  await flushPromises()
}

describe('devices page', () => {
  it('renders the registered devices returned by the management API', async () => {
    await mountDevices({ reader: async () => envelope([device]) })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="devices-table"]').exists()).toBe(true))
    expect(wrapper?.text()).toContain('Reception PC')
    expect(wrapper?.text()).toContain('active')
  })

  it('shows the empty state when the platform has no devices yet', async () => {
    await mountDevices({ reader: async () => envelope([]) })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="empty-state"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="empty-state-body"]').text()).toBe(ar['empty.devices'])
  })

  it('opens a device and lists its applications and authorizations', async () => {
    await mountDevices({
      reader: async () => envelope([device]),
      detailReader: async () => ({ data: detail }),
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="row-open-01device"]').exists()).toBe(true))
    await wrapper?.get('[data-testid="row-open-01device"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(inDialog('device-detail-body')).not.toBeNull())
    expect(inDialog('device-applications')?.textContent).toContain('shop.alalamia.desktop')
    expect(inDialog('device-authorizations')?.textContent).toContain('01auth')
  })

  it('refuses a state change without a reason and never calls the backend', async () => {
    const transitioner = vi.fn(async () => ({ data: detail }))
    await mountDevices({
      reader: async () => envelope([device]),
      detailReader: async () => ({ data: detail }),
      transitioner,
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="row-open-01device"]').exists()).toBe(true))
    await wrapper?.get('[data-testid="row-open-01device"]').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(inDialog('device-transition-apply')).not.toBeNull())

    inDialog('device-transition-apply')?.click()
    await flushPromises()

    expect(transitioner).not.toHaveBeenCalled()
    expect(inDialog('device-transition-failure')?.textContent).toBe(ar['devices.transition.reasonRequired'])
  })

  it('reports a failed transition without hiding the device', async () => {
    const transitioner = vi.fn(async () => {
      throw new Error('forbidden')
    })
    await mountDevices({
      reader: async () => envelope([device]),
      detailReader: async () => ({ data: detail }),
      transitioner,
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="row-open-01device"]').exists()).toBe(true))
    await wrapper?.get('[data-testid="row-open-01device"]').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(inDialog('device-transition-reason')).not.toBeNull())

    const reason = inDialog('device-transition-reason') as HTMLInputElement
    reason.value = 'security incident'
    reason.dispatchEvent(new Event('input'))
    await flushPromises()
    inDialog('device-transition-apply')?.click()
    await flushPromises()

    expect(inDialog('device-detail-body')).not.toBeNull()
  })
})
