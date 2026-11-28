import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { ApiError } from '@/api/errors'
import { useSessionStore } from '@/stores/session'
import { ar } from '@/locales/ar'
import ProductsPage from '@/modules/products/ProductsPage.vue'
import CustomersPage from '@/modules/customers/CustomersPage.vue'
import { renderApp } from '../helpers/renderApp'

interface Reader {
  list(signal?: AbortSignal): Promise<unknown>
}

const MODULES = [
  { key: 'products', path: '/products', title: ar['page.products.title'], empty: ar['empty.products'], component: ProductsPage },
  { key: 'customers', path: '/customers', title: ar['page.customers.title'], empty: ar['empty.customers'], component: CustomersPage },
] as const

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

async function mountModule(component: (typeof MODULES)[number]['component'], reader: Reader): Promise<Pinia> {
  const pinia = createPinia()
  wrapper = mount(component, {
    props: { reader },
    global: {
      plugins: [
        pinia,
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
      ],
    },
  })
  await flushPromises()
  return pinia
}

describe('cross-module isolation', () => {
  it('never reuses one module response for another module', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const plugins = () => [createPinia(), [VueQueryPlugin, { queryClient: client }]] as never[]

    const products = mount(ProductsPage, {
      props: { reader: { list: async () => [{}, {}] } as Reader },
      global: { plugins: plugins() },
    })
    const customers = mount(CustomersPage, {
      props: { reader: { list: async () => [{}, {}, {}] } as Reader },
      global: { plugins: plugins() },
    })

    await vi.waitFor(() =>
      expect(products.get('[data-testid="resource-ready-count"]').text()).toBe('2'),
    )
    await vi.waitFor(() =>
      expect(customers.get('[data-testid="resource-ready-count"]').text()).toBe('3'),
    )

    products.unmount()
    customers.unmount()
  })
})

describe.each(MODULES)('$key workspace', (module) => {
  it('blocks without a contract and never touches the network', async () => {
    vi.mocked(globalThis.fetch).mockClear()
    const rendered = await renderApp(module.path)
    wrapper = rendered.wrapper

    expect(wrapper.get('[data-testid="page-title"]').text()).toBe(module.title)
    expect(wrapper.get('[data-testid="resource-blocked"]').text()).toContain(ar['data.state.blocked.title'])
    expect(wrapper.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="toolbar-hint"]').text()).toBe(ar['data.toolbar.searchDisabled'])
    expect(wrapper.find('[data-testid="resource-ready"]').exists()).toBe(false)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })

  it('renders the received record count from an injected reader', async () => {
    await mountModule(module.component, { list: async () => [{}, {}, {}] })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-ready"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="resource-ready-count"]').text()).toBe('3')
    expect(wrapper?.find('[data-testid="data-table"]').exists()).toBe(false)
    // A search field that filters nothing would be a silent lie; it stays off until a query contract exists.
    expect(wrapper?.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeDefined()
    expect(wrapper?.get('[data-testid="toolbar-hint"]').text()).toBe(ar['data.toolbar.searchPendingContract'])
  })

  it('shows the module empty state for an empty collection', async () => {
    await mountModule(module.component, { list: async () => [] })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="empty-state"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="empty-state-body"]').text()).toBe(module.empty)
  })

  it('expires the session on 401 and offers no retry', async () => {
    const pinia = await mountModule(module.component, {
      list: async () => {
        throw new ApiError({ kind: 'http', status: 401, message: 'unauthorized' })
      },
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    expect(useSessionStore(pinia).status).toBe('expired')
    expect(wrapper?.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('keeps permissions on 403 but still blocks the view', async () => {
    const pinia = await mountModule(module.component, {
      list: async () => {
        throw new ApiError({ kind: 'http', status: 403, message: 'forbidden' })
      },
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-auth"]').exists()).toBe(true))
    expect(useSessionStore(pinia).status).not.toBe('expired')
  })

  it('retries a transient failure through the refresh action', async () => {
    let attempt = 0
    await mountModule(module.component, {
      list: async () => {
        attempt += 1
        if (attempt === 1) throw new ApiError({ kind: 'parse', message: 'invalid payload' })
        return [{}]
      },
    })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-error"]').exists()).toBe(true))
    expect(wrapper?.find('[data-testid="resource-retry"]').exists()).toBe(false)

    await wrapper?.get('[data-testid="toolbar-refresh"]').trigger('click')
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-ready"]').exists()).toBe(true))
    expect(attempt).toBe(2)
  })
})
