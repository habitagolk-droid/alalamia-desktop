import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

/**
 * Store-scoped reporting. The backend computes every figure; the client only renders it and
 * never derives a metric locally.
 */
export class ReportsService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  summary<T = unknown>(storeId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('reports.summary', { ...options, pathParams: { store: storeId } })
  }
}
