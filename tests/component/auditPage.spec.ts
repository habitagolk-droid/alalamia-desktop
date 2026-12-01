import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import AuditPage from '@/modules/audit/AuditPage.vue'
import type { AuditQuery } from '@/services/platform'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const envelope = (rows: unknown[]) => ({
  data: rows,
  meta: { current_page: 1, per_page: 25, total: rows.length, last_page: 1 },
})

const event = {
  id: '01audit',
  sequence: 42,
  action: 'device.state.changed',
  outcome: 'success',
  actor_type: 'user',
  actor_id: '01user',
  scope_type: 'platform',
  scope_key: 'platform',
  created_at: '2026-12-01T09:30:00+00:00',
}

async function mountAudit(reader: (query: AuditQuery) => Promise<unknown>): Promise<void> {
  wrapper = mount(AuditPage, {
    props: { reader },
    global: {
      plugins: [
        seedSession(createPinia(), ['platform.audit.read']),
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        [PrimeVue, { ripple: false, theme: { preset: Aura } }],
      ],
    },
  })
  await flushPromises()
}

describe('audit page', () => {
  it('renders audit rows with their actor and scope', async () => {
    await mountAudit(async () => envelope([event]))

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="audit-table"]').exists()).toBe(true))
    const text = wrapper?.text() ?? ''
    expect(text).toContain('device.state.changed')
    expect(text).toContain('user:01user')
    expect(text).toContain('platform:platform')
  })

  it('sends the committed filters and not every keystroke', async () => {
    const reader = vi.fn(async (_query: AuditQuery) => envelope([event]))
    await mountAudit(reader)
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="audit-table"]').exists()).toBe(true))

    const initialCalls = reader.mock.calls.length
    await wrapper?.get('[data-testid="audit-filter-action"]').setValue('device.state')
    await flushPromises()
    expect(reader.mock.calls.length).toBe(initialCalls)

    await wrapper?.get('[data-testid="audit-filter-apply"]').trigger('click')
    await flushPromises()

    const lastQuery = reader.mock.calls.at(-1)?.[0]
    expect(lastQuery).toMatchObject({ action: 'device.state' })
  })

  it('clears the filters again when reset is pressed', async () => {
    const reader = vi.fn(async (_query: AuditQuery) => envelope([event]))
    await mountAudit(reader)
    await vi.waitFor(() => expect(wrapper?.find('[data-testid="audit-table"]').exists()).toBe(true))

    await wrapper?.get('[data-testid="audit-filter-action"]').setValue('device.state')
    await wrapper?.get('[data-testid="audit-filter-apply"]').trigger('click')
    await flushPromises()

    await wrapper?.get('[data-testid="audit-filter-reset"]').trigger('click')
    await flushPromises()

    expect(reader.mock.calls.at(-1)?.[0]).toEqual({})
  })

  it('shows the empty state for a filter that matches nothing', async () => {
    await mountAudit(async () => envelope([]))

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="empty-state"]').exists()).toBe(true))
    expect(wrapper?.get('[data-testid="empty-state-body"]').text()).toBe(ar['empty.audit'])
  })
})
