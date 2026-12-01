import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Read-only view of the store's external commerce integration. */
export class IntegrationsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  status<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('integrations.status', { ...options, pathParams: { store: storeId } })
  }
}
