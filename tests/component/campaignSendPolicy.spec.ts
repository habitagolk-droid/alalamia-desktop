import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { operationsDictionaries } from '@/operations/i18n'
import { getModuleReadiness } from '@/operations/contracts'

const ar = operationsDictionaries.ar
const en = operationsDictionaries.en
let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.dir = ''
  document.documentElement.lang = ''
})

describe('campaign send policy', () => {
  it('shows the blocked state and every guardrail without send controls', async () => {
    const rendered = await renderApp('/marketing')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="campaign-policy"]')
    expect(card.text()).toContain(ar['campaign.policy.title'])
    expect(card.text()).toContain(ar['campaign.policy.body'])
    expect(wrapper.get('[data-testid="campaign-policy-state"]').text()).toBe(ar['campaign.policy.state'])
    expect(wrapper.get('[data-testid="campaign-policy-blocked"]').text()).toContain(
      String(getModuleReadiness('marketing').missingRequired.length),
    )
    expect(wrapper.get('[data-testid="campaign-policy-no-send"]').text()).toBe(
      ar['campaign.policy.noSend'],
    )

    expect(wrapper.findAll('[data-testid="campaign-gate"]')).toHaveLength(6)
    for (const key of [
      'campaign.gate.approval',
      'campaign.gate.production',
      'campaign.gate.contract',
      'campaign.gate.channel',
      'campaign.gate.audience',
      'campaign.gate.schedule',
    ] as const) {
      expect(card.text()).toContain(ar[key])
    }

    const gates = wrapper.get('[data-testid="campaign-gates"]')
    const headingId = gates.attributes('aria-labelledby')
    expect(headingId).toBeTruthy()
    expect(wrapper.get(`#${headingId}`).text()).toBe(ar['campaign.policy.gatesLabel'])
  })

  it('contains no form, button, table or fabricated figure inside the policy card', async () => {
    const rendered = await renderApp('/marketing')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="campaign-policy"]')
    expect(card.findAll('button')).toHaveLength(0)
    expect(card.findAll('input')).toHaveLength(0)
    expect(card.findAll('form')).toHaveLength(0)
    expect(card.findAll('table')).toHaveLength(0)
    expect(card.findAll('[data-testid="kpi"]')).toHaveLength(0)
    expect(card.findAll('[data-testid="data-table"]')).toHaveLength(0)
  })

  it('renders the guardrails in English without Arabic text', async () => {
    const rendered = await renderApp('/marketing')
    wrapper = rendered.wrapper

    await wrapper.get('[data-testid="locale-en"]').trigger('click')
    await flushPromises()

    const card = wrapper.get('[data-testid="campaign-policy"]')
    expect(card.text()).toContain(en['campaign.policy.title'])
    expect(card.text()).toContain(en['campaign.policy.noSend'])
    expect(card.text()).not.toContain(ar['campaign.policy.title'])
    expect(card.text()).not.toMatch(/[\u0600-\u06FF]/)
  })
})
