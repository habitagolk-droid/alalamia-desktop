import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Conversations domain. Response payloads stay `unknown` until the backend contract is documented. */
export class ConversationsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(options: CallOptions = {}): Promise<T> {
    return this.call<T>('conversations.list', options)
  }

  messages<T = unknown>(conversationId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('conversations.messages', {
      ...options,
      pathParams: { ...options.pathParams, conversationId },
    })
  }
}
