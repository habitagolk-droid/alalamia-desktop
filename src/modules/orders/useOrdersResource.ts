import { computed, type Ref } from 'vue'
import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

export interface OrderQuery {
  status?: string
  search?: string
  per_page?: number
}

export interface OrdersReader {
  list(storeId: string, query: OrderQuery, signal?: AbortSignal): Promise<unknown>
}

export function createProductionOrdersReader(): OrdersReader {
  return {
    list: (storeId, query, signal) =>
      domainServices.orders.list<unknown>(storeId, { query: { ...query }, ...(signal ? { signal } : {}) }),
  }
}

export function useOrdersResource(
  storeId: Ref<string | null>,
  filters: () => OrderQuery,
  getReader: () => OrdersReader = createProductionOrdersReader,
): ResourceQuery<unknown> {
  const key = computed(() => ['orders', 'list', storeId.value, filters()] as const)
  return useListResource(
    key.value,
    (signal) => {
      const store = storeId.value
      if (store === null) return Promise.reject(new Error('no_active_store'))
      return getReader().list(store, filters(), signal)
    },
    { enabled: storeId.value !== null },
  )
}
