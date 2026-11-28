import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/** Customers domain. Response payloads stay `unknown` until the backend contract is documented. */
export class CustomersService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  list<T = unknown>(options: CallOptions = {}): Promise<T> {
    return this.call<T>('customers.list', options)
  }

  detail<T = unknown>(id: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('customers.detail', { ...options, pathParams: { ...options.pathParams, id } })
  }
}
