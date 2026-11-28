import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

/** Customer directory reader. No field names or filters are assumed without a contract. */
export interface CustomersReader {
  list(signal?: AbortSignal): Promise<unknown>
}

export function createProductionCustomersReader(): CustomersReader {
  return { list: (signal) => domainServices.customers.list<unknown>(signal ? { signal } : {}) }
}

export function useCustomersResource(
  getReader: () => CustomersReader = createProductionCustomersReader,
): ResourceQuery<unknown> {
  return useListResource(['customers', 'list'], (signal) => getReader().list(signal))
}
