import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Customers domain. Every route is store-scoped on the backend. */
export class CustomersService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('customers.list', { ...options, pathParams: { store: storeId } })
  }

  detail<T = unknown>(storeId: string, customerId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('customers.detail', {
      ...options,
      pathParams: { store: storeId, customer: customerId },
    })
  }
}
