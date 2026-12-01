import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { operationsDictionaries } from '@/operations/i18n'
import { ar } from '@/locales/ar'
import { en as localeEn } from '@/locales/en'

const en = operationsDictionaries.en
const opAr = operationsDictionaries.ar
let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.dir = ''
  document.documentElement.lang = ''
})

async function renderEnglish(path: string): Promise<VueWrapper> {
  const rendered = await renderApp(path)
  await rendered.wrapper.get('[data-testid="locale-en"]').trigger('click')
  await flushPromises()
  wrapper = rendered.wrapper
  return rendered.wrapper
}

describe('operations modules in English', () => {
  it('renders the reports filter and readiness panel in English LTR without data', async () => {
    const rendered = await renderEnglish('/reports')

    expect(rendered.get('[data-testid="erp-layout"]').attributes('dir')).toBe('ltr')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')

    expect(rendered.get('[data-testid="page-title"]').text()).toBe('Reports')
    expect(rendered.get('[data-testid="report-range-filter"]').text()).toContain(en['range.title'])
    expect(rendered.get('[data-testid="report-range-filter"]').text()).toContain(en['range.noData'])
    expect(rendered.get('[data-testid="operations-readiness"]').text()).toContain(
      en['readiness.sectionTitle'],
    )
    expect(rendered.text()).not.toContain(opAr['readiness.sectionTitle'])
    expect(rendered.findAll('table')).toHaveLength(0)
    expect(rendered.findAll('[data-testid="kpi"]')).toHaveLength(0)
  })

  it('renders the marketing blocked state in English', async () => {
    const rendered = await renderEnglish('/marketing')

    expect(rendered.get('[data-testid="page-title"]').text()).toBe('Notifications & Campaigns')
    expect(rendered.get('[data-testid="operations-readiness"]').text()).toContain(
      en['readiness.module.marketing'],
    )
    expect(rendered.text()).not.toContain(ar['empty.marketing'])
  })

  it('renders the settings, device and security dependencies in English', async () => {
    const rendered = await renderEnglish('/settings')

    expect(rendered.get('[data-testid="device-policy"]').text()).toContain(
      en['device.policy.title'],
    )
    for (const moduleKey of ['settings', 'devices', 'security'] as const) {
      expect(rendered.get(`[data-testid="readiness-${moduleKey}"]`).text()).toContain(
        en[`readiness.module.${moduleKey}`],
      )
    }
    expect(rendered.text()).not.toContain(opAr['device.policy.title'])
  })

  it('keeps the conversations view translated and inert without an active store', async () => {
    const rendered = await renderEnglish('/conversations')

    expect(rendered.get('[data-testid="page-title"]').text()).toBe('Conversations')
    expect(rendered.find('[data-testid="module-status"]').exists()).toBe(false)
    expect(rendered.get('[data-testid="resource-auth"]').text()).toContain(localeEn['data.state.auth.title'])
    expect(rendered.text()).not.toContain(ar['data.state.auth.title'])
    expect(rendered.findAll('table')).toHaveLength(0)
  })
})
