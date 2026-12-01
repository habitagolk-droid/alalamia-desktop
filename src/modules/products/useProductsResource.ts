import { computed, type Ref } from 'vue'
import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

export interface ProductsReader {
  list(storeId: string, signal?: AbortSignal): Promise<unknown>
}

export function createProductionProductsReader(): ProductsReader {
  return {
    list: (storeId, signal) =>
      domainServices.products.list<unknown>(storeId, { ...(signal ? { signal } : {}) }),
  }
}

export function useProductsResource(
  storeId: Ref<string | null>,
  getReader: () => ProductsReader = createProductionProductsReader,
): ResourceQuery<unknown> {
  const key = computed(() => ['products', 'list', storeId.value] as const)
  return useListResource(
    key.value,
    (signal) => {
      const store = storeId.value
      if (store === null) return Promise.reject(new Error('no_active_store'))
      return getReader().list(store, signal)
    },
    { enabled: storeId.value !== null },
  )
}
