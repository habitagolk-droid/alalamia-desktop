import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { ar } from '@/locales/ar'
import { en } from '@/locales/en'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('session status card', () => {
  it('reports an unconfigured session with no permissions', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="session-card"]')
    expect(card.get('[data-testid="session-status"]').text()).toBe(ar['session.status.unconfigured'])
    expect(card.get('[data-testid="session-permissions"]').text()).toBe(ar['session.permissions.none'])
    expect(card.get('[data-testid="session-subject"]').text()).toBe('—')
    expect(card.get('[data-testid="session-storage"]').text()).toContain('Windows Credential Manager')
    expect(card.text()).toContain(ar['session.contractPending'])

    expect(setItem).not.toHaveBeenCalled()
  })

  it('never shows a signed-in state without a real session', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="session-card"]')
    expect(card.text()).not.toContain(ar['session.status.authenticated'])
    expect(card.text()).not.toContain(ar['session.status.anonymous'])
  })

  it('translates the session card', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    await wrapper.get('[data-testid="locale-en"]').trigger('click')
    await flushPromises()

    const card = wrapper.get('[data-testid="session-card"]')
    expect(card.get('[data-testid="session-status"]').text()).toBe(en['session.status.unconfigured'])
    expect(card.get('[data-testid="session-permissions"]').text()).toBe(en['session.permissions.none'])
  })
})
