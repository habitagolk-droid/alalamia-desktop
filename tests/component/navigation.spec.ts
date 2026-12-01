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
  { key: 'orders', title: ar['page.orders.title'], path: '/orders' },
  { key: 'products', title: ar['page.products.title'], path: '/products' },
  { key: 'customers', title: ar['page.customers.title'], path: '/customers' },
  { key: 'conversations', title: ar['page.conversations.title'], path: '/conversations' },
  { key: 'marketing', title: ar['page.marketing.title'], path: '/marketing' },
  { key: 'reports', title: ar['page.reports.title'], path: '/reports' },
  { key: 'settings', title: ar['page.settings.title'], path: '/settings' },
  { key: 'dashboard', title: ar['page.dashboard.title'], path: '/' },
] as const

describe('navigation', () => {
  it('links every module from the sidebar and renders each page inside the shell', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    for (const module of MODULES) {
      // The sidebar entry is a real anchor pointing at the module path; following it must render
      // the module page without tearing the shell down.
      const link = wrapper.get(`[data-testid="nav-item-${module.key}"]`)
      expect(link.element.tagName).toBe('A')
      expect(link.attributes('href')).toBe(module.path)

      await rendered.router.push(module.path)
      await flushPromises()

      expect(rendered.router.currentRoute.value.name).toBe(module.key)
      expect(wrapper.get('[data-testid="page-title"]').text()).toBe(module.title)
      expect(wrapper.get('[data-testid="topbar-title"]').text()).toBe(module.title)
      expect(wrapper.find('[data-testid="app-sidebar"]').exists()).toBe(true)
    }
  })

  it('redirects unknown paths back to the dashboard', async () => {
    const rendered = await renderApp('/does-not-exist', { session: true })
    wrapper = rendered.wrapper

    expect(rendered.router.currentRoute.value.name).toBe('dashboard')
    expect(wrapper.get('[data-testid="page-title"]').text()).toBe(ar['page.dashboard.title'])
  })
})
