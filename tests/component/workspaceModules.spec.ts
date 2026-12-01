import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import { ApiError } from '@/api/errors'
import { ar } from '@/locales/ar'
import { useSessionStore } from '@/stores/session'
import ProductsPage from '@/modules/products/ProductsPage.vue'
import CustomersPage from '@/modules/customers/CustomersPage.vue'
import { seedSession } from '../helpers/session'

interface Reader {
  list(storeId: string, ...rest: never[]): Promise<unknown>
}

const envelope = (rows: unknown[]) => ({ data: rows, meta: { current_page: 1, per_page: 25, total: rows.length, last_page: 1 } })

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

async function mountModule(component: typeof ProductsPage | typeof CustomersPage, reader: Reader): Promise<Pinia> {
  const pinia = seedSession()
  wrapper = mount(component, {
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

describe.each([
  { key: 'products', component: ProductsPage, tableId: 'products-table' },
  { key: 'customers', component: CustomersPage, tableId: 'customers-table' },
] as const)('$key workspace', ({ component, tableId }) => {
  it('renders rows supplied by the injected reader', async () => {
    await mountModule(component as typeof ProductsPage, { list: async () => envelope([{ id: '01a' }, { id: '01b' }]) } as Reader)

    await vi.waitFor(() => expect(wrapper?.find(`[data-testid="${tableId}"]`).exists()).toBe(true))
    expect(wrapper?.find('[data-testid="resource-blocked"]').exists()).toBe(false)
  })

  it('shows the module empty state for an empty collection', async () => {
    await mountModule(component as typeof ProductsPage, { list: async () => envelope([]) } as Reader)

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="empty-state"]').exists()).toBe(true))
  })

  it('expires the session on 401', async () => {
    const pinia = await mountModule(component as typeof ProductsPage, {
      list: async () => {
        throw new ApiError({ kind: 'http', status: 401, message: 'unauthorized' })
      },
    } as Reader)

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    expect(useSessionStore(pinia).status).toBe('expired')
  })

  it('keeps permissions on 403 but still blocks the view', async () => {
    const pinia = await mountModule(component as typeof ProductsPage, {
      list: async () => {
        throw new ApiError({ kind: 'http', status: 403, message: 'forbidden' })
      },
    } as Reader)

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    const session = useSessionStore(pinia)
    expect(session.status).toBe('authenticated')
    expect(session.permissions.length).toBeGreaterThan(0)
  })

  it('retries a transient failure through the refresh action', async () => {
    let offline = true
    const list = vi.fn(async () => {
      if (offline) throw new ApiError({ kind: 'network', message: 'offline' })
      return envelope([{ id: '01a' }])
    })

    await mountModule(component as typeof ProductsPage, { list } as unknown as Reader)
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-error"]').exists()).toBe(true), {
      timeout: 5000,
    })

    offline = false

    await wrapper?.get(`[data-testid="${tableId === 'products-table' ? 'products-refresh' : 'customers-search-action'}"]`).trigger('click')
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-error"]').exists()).toBe(false))
  })
})

describe('products without a store connector', () => {
  it('names the documented backend state instead of claiming the server is unreachable', async () => {
    await mountModule(ProductsPage, {
      list: async () => {
        throw new ApiError({
          kind: 'http',
          status: 404,
          message: 'Http 404',
          details: { errorCode: 'store_integration_unavailable' },
        })
      },
    } as unknown as Reader)

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-blocked"]').exists()).toBe(true))
    expect(wrapper?.text()).toContain(ar['products.integration.unavailable'])
    expect(wrapper?.find('[data-testid="resource-error"]').exists()).toBe(false)
  })
})

describe('cross-module isolation', () => {
  it('never reuses one module response for another module', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const pinia = seedSession()

    const products = mount(ProductsPage, {
      props: { reader: { list: async () => envelope([{}, {}]) } as unknown as never },
      global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }], [PrimeVue, { ripple: false, theme: { preset: Aura } }]] },
    })
    const customers = mount(CustomersPage, {
      props: { reader: { list: async () => envelope([{}, {}, {}]) } as unknown as never },
      global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }], [PrimeVue, { ripple: false, theme: { preset: Aura } }]] },
    })

    await vi.waitFor(() => expect(products.text()).toContain('2 / 2'))
    await vi.waitFor(() => expect(customers.text()).toContain('3 / 3'))

    products.unmount()
    customers.unmount()
  })
})

describe('empty description copy', () => {
  it('keeps per-module empty copy distinct', () => {
    expect(ar['empty.products']).not.toBe(ar['empty.customers'])
  })
})
