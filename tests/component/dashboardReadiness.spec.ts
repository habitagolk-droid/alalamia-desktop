import { afterEach, describe, expect, it } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'
import { ar } from '@/locales/ar'
import { VERIFIED_CONTRACTS } from '@/api/contracts'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import { NAVIGATION_GROUPS } from '@/router/navigation'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('dashboard readiness card', () => {
  it('reports contract and auth readiness from code, not from business data', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    const modules = NAVIGATION_GROUPS.flatMap((group) => group.items)
    const available = modules.filter((item) => item.availability === 'available').length

    expect(wrapper.get('[data-testid="contracts-verified-value"]').text()).toBe(
      String(Object.keys(VERIFIED_CONTRACTS).length),
    )
    expect(wrapper.get('[data-testid="contracts-modules-value"]').text()).toBe(
      `${available} / ${modules.length}`,
    )
    expect(wrapper.get('[data-testid="contracts-auth-value"]').text()).toBe(
      AUTH_RUNTIME_ENABLED ? ar['dashboard.contracts.enabled'] : ar['dashboard.contracts.disabled'],
    )
  })

  it('states the source of the numbers and shows no commercial metrics', async () => {
    const rendered = await renderApp('/')
    wrapper = rendered.wrapper

    const card = wrapper.get('[data-testid="contracts-card"]')
    expect(card.text()).toContain(ar['dashboard.contracts.body'])
    expect(card.text()).not.toMatch(/ريال|SAR|AED|EGP|USD/)
    expect(wrapper.findAll('[data-testid="kpi"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="data-table"]').exists()).toBe(false)
  })
})
