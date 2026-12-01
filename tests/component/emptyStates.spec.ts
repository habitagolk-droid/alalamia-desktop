import { afterEach, describe, expect, it } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { ar } from '@/locales/ar'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const RESOURCE_MODULES = ['orders', 'products', 'customers', 'reports'] as const

describe.each(RESOURCE_MODULES)('%s workspace', (moduleKey) => {
  it('renders the resource view, not a bare placeholder, and still shows no records', async () => {
    const rendered = await renderApp(`/${moduleKey}`)
    wrapper = rendered.wrapper

    expect(wrapper.find('[data-testid="module-status"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="resource-auth"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="empty-state"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="kpi"]')).toHaveLength(0)
    expect(wrapper.find('table').exists()).toBe(false)
  })
})

describe('dashboard', () => {
  it('shows real configuration only, with no operational data', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    expect(wrapper.find('[data-testid="identity-card"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="runtime-value"]').text()).toBe(ar['runtime.browser'])
    expect(wrapper.get('[data-testid="connection-card-state"]').text()).toBe(ar['connection.notConfigured'])
    expect(wrapper.get('[data-testid="base-url-value"]').text()).toBe(ar['dashboard.connection.unset'])
    expect(wrapper.get('[data-testid="modules-card"]').text()).toContain(ar['dashboard.modules.body'])

    const empty = wrapper.get('[data-testid="empty-state"]')
    expect(empty.get('[data-testid="empty-state-body"]').text()).toBe(ar['empty.dashboard'])
    expect(wrapper.findAll('[data-testid="kpi"]')).toHaveLength(0)
  })
})

describe('settings', () => {
  it('exposes only implemented settings and states what is not implemented', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    expect(wrapper.find('[data-testid="settings-locale-ar"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="settings-locale-en"]').exists()).toBe(true)

    const auth = wrapper.get('[data-testid="settings-auth-card"]')
    expect(auth.text()).toContain(ar['settings.session.body'])
    expect(wrapper.find('[data-testid="settings-edit-connection"]').exists()).toBe(true)

    const connection = wrapper.get('[data-testid="settings-connection-card"]')
    expect(connection.text()).toContain(ar['setup.connection.body'])
  })
})
