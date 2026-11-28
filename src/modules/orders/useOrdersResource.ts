import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

/**
 * Minimal reader the Orders view depends on. Views never import the HTTP client or the
 * contract registry directly, so activating the module later means registering the
 * contract and supplying typed rows, not rebuilding the page.
 */
export interface OrdersReader {
  list(signal?: AbortSignal): Promise<unknown>
}

export function createProductionOrdersReader(): OrdersReader {
  return { list: (signal) => domainServices.orders.list<unknown>(signal ? { signal } : {}) }
}

export function useOrdersResource(
  getReader: () => OrdersReader = createProductionOrdersReader,
): ResourceQuery<unknown> {
  return useListResource(['orders', 'list'], (signal) => getReader().list(signal))
}
