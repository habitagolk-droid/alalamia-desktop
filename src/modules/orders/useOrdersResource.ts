import { domainServices } from '@/api'
import { useResourceQuery, type ResourceQuery } from '@/queries/useResourceQuery'
import { useSessionStore } from '@/stores/session'

/**
 * Minimal reader the Orders view depends on. Views never import the HTTP client or the
 * contract registry directly, so activating the module later means registering the
 * contract and supplying typed rows, not rebuilding the page.
 */
export interface OrdersReader {
  list(): Promise<unknown>
}

export function createProductionOrdersReader(): OrdersReader {
  return { list: () => domainServices.orders.list<unknown>() }
}

export function useOrdersResource(
  reader: OrdersReader = createProductionOrdersReader(),
): ResourceQuery<unknown> {
  const session = useSessionStore()

  return useResourceQuery<unknown>({
    key: ['orders', 'list'],
    fetcher: () => reader.list(),
    onAuthFailure: (status) => {
      session.handleApiFailure(status)
    },
  })
}
