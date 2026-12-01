import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import PrimeVue from 'primevue/config'
import Aura from '@primevue/themes/aura'
import ConversationsPage from '@/modules/conversations/ConversationsPage.vue'
import { seedSession } from '../helpers/session'

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const listEnvelope = {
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

const detailEnvelope = {
  data: {
    ...listEnvelope.data[0],
    messages: [
      { id: 'm1', author_type: 'customer', body: 'أحتاج مساعدة', visibility: 'public', created_at: '2026-12-01T10:57:18+00:00' },
    ],
  },
}

function mountPage(permissions?: readonly string[]): void {
  const pinia = seedSession(undefined, permissions)
  wrapper = mount(ConversationsPage, {
    props: {
      reader: async () => listEnvelope,
      detailReader: async () => detailEnvelope,
    },
    global: {
      plugins: [
        pinia,
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        [PrimeVue, { ripple: false, theme: { preset: Aura } }],
      ],
    },
  })
}

describe('conversations page', () => {
  it('renders the store conversations returned by the backend envelope', async () => {
    mountPage()
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="conversation-list"]').exists()).toBe(true))
    expect(wrapper?.text()).toContain('أحمد العتيبي')
    expect(wrapper?.get('[data-testid="conversation-count"]').text()).toContain('1 / 1')
  })

  it('loads the detail and its messages when a conversation is selected', async () => {
    mountPage()
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="conversation-01conv"]').exists()).toBe(true))
    await wrapper?.get('[data-testid="conversation-01conv"]').trigger('click')
    await flushPromises()

    expect(wrapper?.get('[data-testid="detail-title"]').text()).toBe('أحمد العتيبي')
    expect(wrapper?.find('[data-testid="message-customer"]').exists()).toBe(true)
    expect(wrapper?.find('[data-testid="reply-body"]').exists()).toBe(true)
  })

  it('hides reply and assign controls when the session lacks those permissions', async () => {
    mountPage(['conversations.read'])
    await flushPromises()

    await vi.waitFor(() => expect(wrapper?.find('[data-testid="conversation-01conv"]').exists()).toBe(true))
    await wrapper?.get('[data-testid="conversation-01conv"]').trigger('click')
    await flushPromises()

    expect(wrapper?.find('[data-testid="reply-body"]').exists()).toBe(false)
    expect(wrapper?.find('[data-testid="assignee"]').exists()).toBe(false)
  })
})
