import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Products domain. Response payloads stay `unknown` until the backend contract is documented. */
export class ProductsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(options: CallOptions = {}): Promise<T> {
    return this.call<T>('products.list', options)
  }

  detail<T = unknown>(id: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('products.detail', { ...options, pathParams: { ...options.pathParams, id } })
  }
}
