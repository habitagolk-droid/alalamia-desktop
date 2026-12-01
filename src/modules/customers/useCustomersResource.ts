import { computed, type Ref } from 'vue'
import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

export interface CustomerQuery {
  search?: string
  per_page?: number
}

/** Customer directory reader, scoped to the active store. */
export interface CustomersReader {
  list(storeId: string, query: CustomerQuery, signal?: AbortSignal): Promise<unknown>
}

export function createProductionCustomersReader(): CustomersReader {
  return {
    list: (storeId, query, signal) =>
      domainServices.customers.list<unknown>(storeId, { query: { ...query }, ...(signal ? { signal } : {}) }),
  }
}

export function useCustomersResource(
  storeId: Ref<string | null>,
  filters: () => CustomerQuery,
  getReader: () => CustomersReader = createProductionCustomersReader,
): ResourceQuery<unknown> {
  const key = computed(() => ['customers', 'list', storeId.value, filters()] as const)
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
