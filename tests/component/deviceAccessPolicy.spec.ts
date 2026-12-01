import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { operationsDictionaries } from '@/operations/i18n'
import { DOCUMENTED_DEVICE_ACTIONS } from '@/operations/devicePolicy'

const ar = operationsDictionaries.ar
let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('device access policy', () => {
  it('lists only the four documented record actions and states the blocked contract', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="device-policy"]')
    expect(card.text()).toContain(ar['device.policy.title'])
    expect(card.text()).toContain(ar['device.policy.body'])
    expect(wrapper.get('[data-testid="device-policy-state"]').text()).toBe(ar['readiness.blocked'])
    // Listing, detail and state changes are registered; device registration has no screen yet.
    expect(wrapper.get('[data-testid="device-policy-blocked"]').text()).toContain('1')

    for (const action of DOCUMENTED_DEVICE_ACTIONS) {
      expect(wrapper.find(`[data-testid="device-action-${action}"]`).exists()).toBe(true)
    }
    expect(wrapper.findAll('[data-testid^="device-action-"]')).toHaveLength(4)
    expect(wrapper.find('[data-testid="device-action-remote"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="device-action-execute"]').exists()).toBe(false)

    const actions = wrapper.get('[data-testid="device-actions"]')
    const headingId = actions.attributes('aria-labelledby')
    expect(headingId).toBeTruthy()
    expect(wrapper.get(`#${headingId}`).text()).toBe(ar['device.policy.actionLabel'])
    expect(wrapper.get('[data-testid="device-policy-remote"]').text()).toBe(
      ar['device.policy.remote'],
    )
  })

  it('does not render device data, tables or estimated figures', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="device-policy"]')
    expect(card.find('table').exists()).toBe(false)
    expect(card.findAll('[data-testid="data-table"]')).toHaveLength(0)
    expect(card.findAll('[data-testid="kpi"]')).toHaveLength(0)
  })

  it('translates the policy with the interface language', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    await wrapper.get('[data-testid="settings-locale-en"]').trigger('click')
    await flushPromises()

    const card = wrapper.get('[data-testid="device-policy"]')
    expect(card.text()).toContain(operationsDictionaries.en['device.policy.title'])
    expect(card.text()).toContain(operationsDictionaries.en['device.policy.remote'])
    expect(card.text()).not.toContain(ar['device.policy.title'])
  })
})
