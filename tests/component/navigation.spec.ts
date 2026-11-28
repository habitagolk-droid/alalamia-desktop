import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { ar } from '@/locales/ar'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const MODULES = [
  { key: 'orders', title: ar['page.orders.title'] },
  { key: 'products', title: ar['page.products.title'] },
  { key: 'customers', title: ar['page.customers.title'] },
  { key: 'conversations', title: ar['page.conversations.title'] },
  { key: 'marketing', title: ar['page.marketing.title'] },
  { key: 'reports', title: ar['page.reports.title'] },
  { key: 'settings', title: ar['page.settings.title'] },
  { key: 'dashboard', title: ar['page.dashboard.title'] },
] as const

describe('navigation', () => {
  it('navigates to every module from the sidebar and keeps the shell mounted', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    for (const module of MODULES) {
      await wrapper.get(`[data-testid="nav-item-${module.key}"]`).trigger('click')
      await flushPromises()
      await flushPromises()

      expect(rendered.router.currentRoute.value.name).toBe(module.key)
      expect(wrapper.get('[data-testid="page-title"]').text()).toBe(module.title)
      expect(wrapper.get('[data-testid="topbar-title"]').text()).toBe(module.title)
      expect(wrapper.find('[data-testid="app-sidebar"]').exists()).toBe(true)
    }
  })

  it('redirects unknown paths back to the dashboard', async () => {
    const rendered = await renderApp('/does-not-exist')
    wrapper = rendered.wrapper

    expect(rendered.router.currentRoute.value.name).toBe('dashboard')
    expect(wrapper.get('[data-testid="page-title"]').text()).toBe(ar['page.dashboard.title'])
  })
})
