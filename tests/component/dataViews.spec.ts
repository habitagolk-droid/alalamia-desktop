import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { createPinia } from 'pinia'
import ResourceSection from '@/components/data/ResourceSection.vue'
import ToolbarShell from '@/components/data/ToolbarShell.vue'
import PaginationBar from '@/components/data/PaginationBar.vue'
import DataTableShell from '@/components/data/DataTableShell.vue'
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { ar } from '@/locales/ar'
import type { ResourceFailure } from '@/resources/types'

const plugins = () => [createPinia()]

const failure = (overrides: Partial<ResourceFailure> = {}): ResourceFailure => ({
  kind: 'http',
  status: 500,
  retryable: false,
  message: 'server error',
  code: null,
  ...overrides,
})

describe('ResourceSection', () => {
  it('renders a loading placeholder', () => {
    const wrapper = mount(ResourceSection, {
      props: { status: 'loading' },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="resource-loading"]').attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toContain(ar['data.loading'])
  })

  it('explains an unverified contract instead of showing data', () => {
    const wrapper = mount(ResourceSection, {
      props: { status: 'blocked', failure: failure({ kind: 'contract', retryable: false }) },
      global: { plugins: plugins() },
    })

    const blocked = wrapper.get('[data-testid="resource-blocked"]')
    expect(blocked.text()).toContain(ar['data.state.blocked.title'])
    expect(blocked.text()).toContain(ar['data.state.blocked.body'])
    expect(wrapper.find('[data-testid="data-table"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('shows the auth state without offering a retry', () => {
    const wrapper = mount(ResourceSection, {
      props: { status: 'auth', failure: failure({ kind: 'expired', status: 401 }) },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="resource-auth"]').text()).toContain(ar['data.state.auth.title'])
    expect(wrapper.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('offers a retry only for retryable failures', async () => {
    const retryable = mount(ResourceSection, {
      props: { status: 'error', failure: failure({ kind: 'network', retryable: true }) },
      global: { plugins: plugins() },
    })

    await retryable.get('[data-testid="resource-retry"]').trigger('click')
    expect(retryable.emitted('retry')).toHaveLength(1)

    const permanent = mount(ResourceSection, {
      props: { status: 'error', failure: failure({ retryable: false }) },
      global: { plugins: plugins() },
    })
    expect(permanent.find('[data-testid="resource-retry"]').exists()).toBe(false)
  })

  it('renders an empty state with the provided copy', () => {
    const wrapper = mount(ResourceSection, {
      props: {
        status: 'empty',
        emptyTitle: 'عنوان',
        emptyDescription: 'وصف',
      },
      global: { plugins: plugins() },
    })

    const empty = wrapper.get('[data-testid="empty-state"]')
    expect(empty.get('[data-testid="empty-state-title"]').text()).toBe('عنوان')
    expect(empty.get('[data-testid="empty-state-body"]').text()).toBe('وصف')
  })

  it('renders slot content when data is ready', () => {
    const wrapper = mount(ResourceSection, {
      props: { status: 'ready' },
      global: { plugins: plugins() },
      slots: { default: '<p data-testid="payload">ready</p>' },
    })

    expect(wrapper.get('[data-testid="payload"]').text()).toBe('ready')
  })
})

describe('ResourceSection accessibility', () => {
  it('announces non-error states politely and errors assertively', () => {
    const loading = mount(ResourceSection, {
      props: { status: 'loading' },
      global: { plugins: plugins() },
    })
    const loadingRegion = loading.get('[data-testid="resource-loading"]')
    expect(loadingRegion.attributes('role')).toBe('status')
    expect(loadingRegion.attributes('aria-live')).toBe('polite')
    expect(loadingRegion.attributes('aria-busy')).toBe('true')

    const blocked = mount(ResourceSection, {
      props: { status: 'blocked', failure: failure({ kind: 'contract' }) },
      global: { plugins: plugins() },
    })
    expect(blocked.get('[data-testid="resource-blocked"]').attributes('role')).toBe('status')

    const auth = mount(ResourceSection, {
      props: { status: 'auth', failure: failure({ kind: 'expired', status: 401 }) },
      global: { plugins: plugins() },
    })
    expect(auth.get('[data-testid="resource-auth"]').attributes('aria-live')).toBe('polite')

    const error = mount(ResourceSection, {
      props: { status: 'error', failure: failure({ kind: 'network', retryable: true }) },
      global: { plugins: plugins() },
    })
    const errorRegion = error.get('[data-testid="resource-error"]')
    expect(errorRegion.attributes('role')).toBe('alert')
    expect(errorRegion.attributes('aria-live')).toBe('assertive')
  })
})

describe('ToolbarShell', () => {
  it('emits typed input and refresh actions', async () => {
    const wrapper = mount(ToolbarShell, {
      props: { modelValue: '', placeholder: ar['data.toolbar.search'] },
      global: { plugins: plugins() },
    })

    const search = wrapper.get('[data-testid="toolbar-search"]')
    expect(search.attributes('disabled')).toBeUndefined()
    await search.setValue('طلب')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['طلب'])

    await wrapper.get('[data-testid="toolbar-refresh"]').trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
  })

  it('disables search and shows the reason when data is unavailable', () => {
    const wrapper = mount(ToolbarShell, {
      props: {
        modelValue: '',
        placeholder: ar['data.toolbar.search'],
        disabled: true,
        hint: ar['data.toolbar.searchDisabled'],
      },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="toolbar-hint"]').text()).toBe(ar['data.toolbar.searchDisabled'])
  })

  it('links the disabled reason to the search field for assistive technology', () => {
    const wrapper = mount(ToolbarShell, {
      props: {
        modelValue: '',
        placeholder: ar['data.toolbar.search'],
        disabled: true,
        hint: ar['data.toolbar.searchDisabled'],
      },
      global: { plugins: plugins() },
    })

    const describedBy = wrapper.get('[data-testid="toolbar-search"]').attributes('aria-describedby')
    expect(describedBy).toBeDefined()
    expect(wrapper.get('[data-testid="toolbar-hint"]').attributes('id')).toBe(describedBy)
  })

  it('omits the description link when there is no hint', () => {
    const wrapper = mount(ToolbarShell, {
      props: { modelValue: '', placeholder: ar['data.toolbar.search'] },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="toolbar-search"]').attributes('aria-describedby')).toBeUndefined()
  })

  it('marks the refresh action busy while a read is running', () => {
    const wrapper = mount(ToolbarShell, {
      props: { modelValue: '', placeholder: ar['data.toolbar.search'], busy: true },
      global: { plugins: plugins() },
    })

    const refresh = wrapper.get('[data-testid="toolbar-refresh"]')
    expect(refresh.attributes('disabled')).toBeDefined()
    expect(refresh.attributes('aria-busy')).toBe('true')
  })
})

describe('PaginationBar', () => {
  it('clamps navigation to the available page range', async () => {
    const wrapper = mount(PaginationBar, {
      props: { page: 1, pageCount: 3 },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="pagination-prev"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="pagination-next"]').trigger('click')
    expect(wrapper.emitted('update:page')?.[0]).toEqual([2])
    expect(wrapper.get('[data-testid="pagination-summary"]').text()).toBe('1 / 3')
  })

  it('does not emit when navigation is disabled', async () => {
    const wrapper = mount(PaginationBar, {
      props: { page: 2, pageCount: 3, disabled: true },
      global: { plugins: plugins() },
    })

    await wrapper.get('[data-testid="pagination-next"]').trigger('click')
    await wrapper.get('[data-testid="pagination-prev"]').trigger('click')
    expect(wrapper.emitted('update:page')).toBeUndefined()
  })
})

describe('ResourceWorkspace search seam', () => {
  const baseProps = {
    title: 'T',
    description: 'D',
    status: 'ready' as const,
    failure: null,
    data: [{}, {}],
    emptyDescription: 'E',
  }

  it('keeps search disabled by default so it never pretends to filter', () => {
    const wrapper = mount(ResourceWorkspace, {
      props: baseProps,
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="toolbar-hint"]').text()).toBe(
      ar['data.toolbar.searchPendingContract'],
    )
    expect(wrapper.get('[data-testid="toolbar-refresh"]').attributes('disabled')).toBeUndefined()
  })

  it('enables search only when a module declares a query contract', () => {
    const wrapper = mount(ResourceWorkspace, {
      props: { ...baseProps, searchEnabled: true },
      global: { plugins: plugins() },
    })

    expect(wrapper.get('[data-testid="toolbar-search"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[data-testid="toolbar-hint"]').exists()).toBe(false)
  })
})

describe('DataTableShell', () => {
  const columns = [
    { key: 'alpha', label: 'Alpha' },
    { key: 'beta', label: 'Beta', align: 'end' as const },
  ]

  it('renders headers and scoped cells', () => {
    const wrapper = mount(DataTableShell, {
      props: { columns, rows: [{ a: 1 }, { a: 2 }] },
      global: { plugins: plugins() },
      slots: {
        cell: ({ row, index }: { row: unknown; index: number }) =>
          h('span', `${index}:${(row as { a: number }).a}`),
      },
    })

    const headers = wrapper.findAll('th')
    expect(headers.map((h) => h.text())).toEqual(['Alpha', 'Beta'])
    expect(headers[1]?.classes()).toContain('text-end')

    const cells = wrapper.findAll('td')
    expect(cells).toHaveLength(4)
    expect(cells[0]?.text()).toBe('0:1')
    expect(cells[3]?.text()).toBe('1:2')
  })

  it('renders an empty table body without inventing rows', () => {
    const wrapper = mount(DataTableShell, {
      props: { columns, rows: [] },
      global: { plugins: plugins() },
    })

    expect(wrapper.find('[data-testid="data-table"]').exists()).toBe(true)
    expect(wrapper.findAll('tbody tr')).toHaveLength(0)
  })
})
