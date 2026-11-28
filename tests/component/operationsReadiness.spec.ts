import { afterEach, describe, expect, it } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { operationsDictionaries } from '@/operations/i18n'

const messages = operationsDictionaries.ar

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const MODULES = [
  ['/conversations', 'conversations'],
  ['/marketing', 'marketing'],
  ['/reports', 'reports'],
] as const

describe('operations readiness panel', () => {
  for (const [path, moduleKey] of MODULES) {
    it(`reports the blocked contract state on ${moduleKey} without fabricating data`, async () => {
      const rendered = await renderApp(path)
      wrapper = rendered.wrapper

      const panel = wrapper.get('[data-testid="operations-readiness"]')
      expect(panel.text()).toContain(messages['readiness.sectionTitle'])
      expect(panel.text()).toContain(messages['readiness.explainer'])

      const section = wrapper.get(`[data-testid="readiness-${moduleKey}"]`)
      expect(section.text()).toContain(messages['readiness.blocked'])
      expect(section.text()).toContain(messages['readiness.missing'])

      expect(panel.findAll('[data-testid="readiness-requirement"]').length).toBeGreaterThan(0)
      expect(panel.findAll('[data-testid="kpi"]')).toHaveLength(0)
      expect(panel.findAll('[data-testid="data-table"]')).toHaveLength(0)
      expect(panel.find('table').exists()).toBe(false)
    })
  }

  it('groups the settings, devices and security dependencies on the settings page', async () => {
    const rendered = await renderApp('/settings')
    wrapper = rendered.wrapper

    for (const moduleKey of ['settings', 'devices', 'security'] as const) {
      expect(wrapper.find(`[data-testid="readiness-${moduleKey}"]`).exists()).toBe(true)
    }
    expect(wrapper.get('[data-testid="readiness-settings"]').text()).toContain(
      messages['op.employees.list'],
    )
  })

  it('marks report export as optional rather than required', async () => {
    const rendered = await renderApp('/reports')
    wrapper = rendered.wrapper

    const reports = wrapper.get('[data-testid="readiness-reports"]')
    expect(reports.text()).toContain(messages['op.reports.export'])
    expect(reports.text()).toContain(messages['readiness.optional'])
  })
})
