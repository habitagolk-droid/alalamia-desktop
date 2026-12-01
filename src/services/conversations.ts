import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

type ConversationOptions = CallOptions & { storeId: string }

/**
 * Conversations domain. Every route is store-scoped on the backend, so the caller must pass
 * the active store; the backend still authorises each call per store.
 */
export class ConversationsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>({ storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.list', { ...options, pathParams: { store: storeId } })
  }

  detail<T = unknown>(conversationId: string, { storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.detail', {
      ...options,
      pathParams: { store: storeId, conversation: conversationId },
    })
  }

  reply<T = unknown>(conversationId: string, body: string, { storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.reply', {
      ...options,
      body: { body },
      pathParams: { store: storeId, conversation: conversationId },
    })
  }

  assign<T = unknown>(conversationId: string, userId: string, { storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.assign', {
      ...options,
      body: { user_id: userId },
      pathParams: { store: storeId, conversation: conversationId },
    })
  }

  close<T = unknown>(conversationId: string, { storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.close', {
      ...options,
      pathParams: { store: storeId, conversation: conversationId },
    })
  }

  reopen<T = unknown>(conversationId: string, { storeId, ...options }: ConversationOptions): Promise<T> {
    return this.call<T>('conversations.reopen', {
      ...options,
      pathParams: { store: storeId, conversation: conversationId },
    })
  }

  setPriority<T = unknown>(
    conversationId: string,
    priority: string,
    { storeId, ...options }: ConversationOptions,
  ): Promise<T> {
    return this.call<T>('conversations.priority', {
      ...options,
      body: { priority },
      pathParams: { store: storeId, conversation: conversationId },
    })
  }
}
