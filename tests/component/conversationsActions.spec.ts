import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import type { Plugin } from 'vue'
import ConversationsPage from '@/modules/conversations/ConversationsPage.vue'
import type { ConversationActions } from '@/modules/conversations/actions'
import { ar } from '@/locales/ar'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const listBody = {
  data: [
    {
      id: '01conv',
      channel: 'web',
      customer_ref: 'cust-1001',
      customer_name: 'أحمد العتيبي',
      status: 'open',
      priority: 'normal',
      assigned_user_id: null,
      last_message_at: '2026-12-01T10:57:18+00:00',
    },
  ],
  meta: { current_page: 1, per_page: 25, total: 1, last_page: 1 },
}

function detailBody(status: string, priority = 'normal') {
  return {
    data: {
      ...listBody.data[0],
      status,
      priority,
      messages: [
        { id: 'm1', author_type: 'customer', body: 'أحتاج مساعدة', visibility: 'public', created_at: '2026-12-01T10:57:18+00:00' },
      ],
    },
  }
}

function spyActions(): ConversationActions {
  return {
    reply: vi.fn(async () => ({})),
    assign: vi.fn(async () => ({})),
    close: vi.fn(async () => ({})),
    reopen: vi.fn(async () => ({})),
    setPriority: vi.fn(async () => ({})),
  }
}

function mountPage(actions: ConversationActions, status = 'open'): void {
  const pinia = seedSession()
  const plugins: Array<Plugin | [Plugin, ...unknown[]]> = [
    pinia,
    [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
    [PrimeVue, { ripple: false, theme: { preset: Aura } }],
  ]
  wrapper = mount(ConversationsPage, {
    props: {
      reader: async () => listBody,
      detailReader: async () => detailBody(status),
      actions,
    },
    global: { plugins },
  })
}

async function openFirstConversation(): Promise<void> {
  await flushPromises()
  await vi.waitFor(() => expect(wrapper?.find('[data-testid="conversation-01conv"]').exists()).toBe(true))
  await wrapper!.get('[data-testid="conversation-01conv"]').trigger('click')
  await flushPromises()
  await vi.waitFor(() => expect(wrapper?.find('[data-testid="detail-title"]').exists()).toBe(true))
}

describe('conversation actions', () => {
  it('asks for confirmation before closing, and only then calls the backend', async () => {
    const actions = spyActions()
    mountPage(actions)
    await openFirstConversation()

    await wrapper!.get('[data-testid="close-action"]').trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain(ar['conversations.confirm.close.title'])
    expect(actions.close).not.toHaveBeenCalled()

    const confirm = document.querySelector('[data-testid="close-confirm-action"]') as HTMLButtonElement
    confirm.click()
    await flushPromises()

    expect(actions.close).toHaveBeenCalledWith('01store', '01conv')
  })

  it('changes priority through the dedicated endpoint', async () => {
    const actions = spyActions()
    mountPage(actions)
    await openFirstConversation()

    expect(wrapper!.find('[data-testid="priority-select"]').exists()).toBe(true)

    const select = wrapper!
      .findAllComponents({ name: 'Select' })
      .find((candidate) => candidate.attributes('data-testid') === 'priority-select')
    expect(select).toBeDefined()
    select!.vm.$emit('update:modelValue', 'urgent')
    await flushPromises()

    expect(actions.setPriority).toHaveBeenCalledWith('01store', '01conv', 'urgent')
  })

  it('offers reopen instead of reply on a closed conversation', async () => {
    const actions = spyActions()
    mountPage(actions, 'closed')
    await openFirstConversation()

    expect(wrapper!.find('[data-testid="reply-body"]').exists()).toBe(false)
    await wrapper!.get('[data-testid="reopen-action"]').trigger('click')
    await flushPromises()

    expect(actions.reopen).toHaveBeenCalledWith('01store', '01conv')
  })
})
