import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import StoresPage from '@/modules/stores/StoresPage.vue'
import TeamPage from '@/modules/team/TeamPage.vue'
import type { Plugin } from 'vue'
import { ar } from '@/locales/ar'
import { useSessionStore } from '@/stores/session'
import { seedSession, TEST_STORE_ID } from '../helpers/session'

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

describe('stores page', () => {
  it('lists the session memberships, marks the active store and switches scope', async () => {
    const pinia = seedSession()
    const session = useSessionStore()
    session.grants = {
      ...session.grants!,
      stores: [
        { id: TEST_STORE_ID, tenant_id: '01tenant', name: 'Store', slug: 'store' },
        { id: '01second', tenant_id: '01tenant', name: 'Second store', slug: 'second' },
      ],
    }

    wrapper = mount(StoresPage, {
      props: { reader: async () => ({ data: [{ id: TEST_STORE_ID, name: 'Store', slug: 'store' }] }) },
      global: { plugins: plugins(pinia) },
    })
    await flushPromises()

    const list = wrapper.get('[data-testid="stores-list"]')
    expect(list.text()).toContain('Store')
    expect(list.text()).toContain('Second store')
    expect(wrapper.get('[data-testid="store-active-tag"]').text()).toBe(ar['stores.active'])

    await wrapper.get('[data-testid="store-activate-01second"]').trigger('click')
    await flushPromises()

    expect(useSessionStore().activeStore?.id).toBe('01second')
  })

  it('states that store isolation is enforced by the backend', async () => {
    wrapper = mount(StoresPage, {
      props: { reader: async () => ({ data: [] }) },
      global: { plugins: plugins(seedSession()) },
    })
    await flushPromises()

    expect(wrapper.get('[data-testid="stores-scope-note"]').text()).toBe(ar['stores.scopeNote'])
  })
})

describe('team page', () => {
  it('renders members with their server-provided roles and never maps roles to permissions', async () => {
    wrapper = mount(TeamPage, {
      props: {
        reader: async () => ({
          data: [{ id: '01user', name: 'Local Agent', email: 'agent@example.invalid', roles: [{ key: 'store-manager', name: 'مدير المتجر' }] }],
          meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
        }),
      },
      global: { plugins: plugins(seedSession()) },
    })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="team-table"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="team-table"]').text()).toContain('مدير المتجر')
    expect(wrapper?.get('[data-testid="team-permissions-note"]').text()).toBe(ar['team.permissions.note'])
  })
})
