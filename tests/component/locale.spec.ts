import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('interface language', () => {
  it('switches the shell to English and flips the direction to LTR', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    expect(wrapper.get('[data-testid="erp-layout"]').attributes('dir')).toBe('rtl')

    await wrapper.get('[data-testid="locale-en"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="erp-layout"]').attributes('dir')).toBe('ltr')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')

    const labels = wrapper.findAll('[data-testid="nav-label"]').map((node) => node.text())
    expect(labels.slice(0, 3)).toEqual(['Dashboard', 'Conversations', 'Customers'])
    expect(wrapper.get('[data-testid="page-title"]').text()).toBe('Dashboard')
    expect(wrapper.get('[data-testid="connection-badge"]').text()).toBe('Not configured')
  })

  it('switches back to Arabic RTL', async () => {
    const rendered = await renderApp('/', { session: true })
    wrapper = rendered.wrapper

    await wrapper.get('[data-testid="locale-en"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="locale-ar"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="erp-layout"]').attributes('dir')).toBe('rtl')
    expect(wrapper.get('[data-testid="page-title"]').text()).toBe('لوحة التحكم')
  })

  it('changes the language from the settings module as well', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    await wrapper.get('[data-testid="settings-locale-en"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="page-title"]').text()).toBe('Settings')
  })
})
