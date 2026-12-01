import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Products domain. The backend answers 404 store_integration_unavailable until linked. */
export class ProductsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('products.list', { ...options, pathParams: { store: storeId } })
  }
}
