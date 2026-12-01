import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { ar } from '@/locales/ar'
import { renderApp } from '../helpers/renderApp'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('ERP shell', () => {
  it('renders an Arabic RTL shell with every module in the sidebar', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    const layout = wrapper.get('[data-testid="erp-layout"]')
    expect(layout.attributes('dir')).toBe('rtl')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')

    expect(wrapper.find('[data-testid="app-sidebar"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="app-topbar"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="workspace"]').exists()).toBe(true)

    const labels = wrapper.findAll('[data-testid="nav-label"]').map((node) => node.text())
    // Order comes from the module registry: service work first, then growth, then system.
    expect(labels).toEqual([
      'لوحة التحكم',
      'المحادثات',
      'العملاء',
      'الطلبات',
      'المنتجات',
      'المتاجر',
      'الموظفون',
      'الإشعارات والحملات',
      'التقارير',
      'الإعدادات',
    ])
  })

  it('collapses and expands the sidebar', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    const sidebar = (): ReturnType<VueWrapper['get']> => wrapper!.get('[data-testid="app-sidebar"]')
    const labelCount = (): number => wrapper!.findAll('[data-testid="nav-label"]').length

    expect(sidebar().attributes('data-collapsed')).toBe('false')
    expect(labelCount()).toBe(10)

    await wrapper.get('[data-testid="sidebar-toggle"]').trigger('click')
    await flushPromises()

    expect(sidebar().attributes('data-collapsed')).toBe('true')
    expect(labelCount()).toBe(0)

    await wrapper.get('[data-testid="sidebar-toggle"]').trigger('click')
    await flushPromises()

    expect(sidebar().attributes('data-collapsed')).toBe('false')
    expect(labelCount()).toBe(10)
  })

  it('reports a verified connection once a session is streaming real data', async () => {
    const rendered = await renderApp('/', { session: true, apiBaseUrl: 'http://127.0.0.1:8081/api' })
    wrapper = rendered.wrapper

    expect(wrapper.get('[data-testid="connection-badge"]').text()).toBe(ar['connection.verified'])
  })

  it('shows an honest connection state in the topbar', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    const badge = wrapper.get('[data-testid="connection-badge"]')
    expect(badge.text()).toBe('غير مهيّأ')
    expect(wrapper.get('[data-testid="topbar-title"]').text()).toBe('لوحة التحكم')
  })
})
