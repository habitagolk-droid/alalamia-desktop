import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Orders domain. Every route is store-scoped on the backend. */
export class OrdersService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('orders.list', { ...options, pathParams: { store: storeId } })
  }

  detail<T = unknown>(storeId: string, orderId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('orders.detail', {
      ...options,
      pathParams: { store: storeId, order: orderId },
    })
  }
}
