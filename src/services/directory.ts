import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Store directory and store members, both scoped by the session on the backend. */
export class DirectoryService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  stores<T = unknown>(options: CallOptions = {}): Promise<T> {
    return this.call<T>('stores.list', options)
  }

  members<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('members.list', { ...options, pathParams: { store: storeId } })
  }
}
