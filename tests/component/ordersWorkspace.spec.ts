import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { ApiError } from '@/api/errors'
import OrdersPage from '@/modules/orders/OrdersPage.vue'
import type { OrdersReader } from '@/modules/orders/useOrdersResource'
import { useSessionStore } from '@/stores/session'
import { ar } from '@/locales/ar'
import { renderApp } from '../helpers/renderApp'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

async function mountOrders(reader: OrdersReader): Promise<Pinia> {
  const pinia = createPinia()
  wrapper = mount(OrdersPage, {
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

describe('orders workspace', () => {
  it('shows the blocked state against the real, contract-less service', async () => {
    const rendered = await renderApp('/orders')
    wrapper = rendered.wrapper

    const blocked = wrapper.get('[data-testid="resource-blocked"]')
    expect(blocked.text()).toContain(ar['data.state.blocked.title'])

    const search = wrapper.get('[data-testid="toolbar-search"]')
    expect(search.attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="toolbar-hint"]').text()).toBe(ar['data.toolbar.searchDisabled'])

    expect(wrapper.find('[data-testid="data-table"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="resource-ready"]').exists()).toBe(false)
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })

  it('renders the received records when a reader supplies data', async () => {
    await mountOrders({ list: async () => [{}, {}] })

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="resource-ready"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="resource-ready-count"]').text()).toBe('2')
    expect(wrapper?.find('[data-testid="resource-blocked"]').exists()).toBe(false)
    expect(wrapper?.find('[data-testid="data-table"]').exists()).toBe(false)
    expect(wrapper?.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeDefined()
  })

  it('renders the module empty state for an empty collection', async () => {
    await mountOrders({ list: async () => [] })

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

  it('uses a replaced reader on the next refresh', async () => {
    const first = vi.fn(async () => [{}])
    const second = vi.fn(async () => [{}, {}])

    await mountOrders({ list: first })
    await vi.waitFor(() => expect(wrapper?.get('[data-testid="resource-ready-count"]').text()).toBe('1'))

    await wrapper?.setProps({ reader: { list: second } })
    await wrapper?.get('[data-testid="toolbar-refresh"]').trigger('click')

    await vi.waitFor(() => expect(wrapper?.get('[data-testid="resource-ready-count"]').text()).toBe('2'))
    expect(second).toHaveBeenCalled()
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
})
