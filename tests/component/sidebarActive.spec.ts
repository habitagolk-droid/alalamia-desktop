import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { renderApp } from '../helpers/renderApp'

const ACTIVE = 'font-semibold'

describe('sidebar active state', () => {
  it('marks only the module the route belongs to', async () => {
    const { wrapper } = await renderApp('/settings', { session: true })
    await flushPromises()

    const classes = (key: string): string[] => wrapper.get(`[data-testid="nav-item-${key}"]`).classes()

    expect(classes('settings')).toContain(ACTIVE)
    expect(classes('reports')).not.toContain(ACTIVE)
    expect(wrapper.findAll(`[data-testid^="nav-item-"]`).filter((node) => node.classes().includes(ACTIVE))).toHaveLength(1)
  })
})
