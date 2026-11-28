import { domainServices } from '@/api'
import { useListResource } from '@/queries/useListResource'
import type { ResourceQuery } from '@/queries/useResourceQuery'

/** Product catalog reader. No field names are assumed until the contract is documented. */
export interface ProductsReader {
  list(signal?: AbortSignal): Promise<unknown>
}

export function createProductionProductsReader(): ProductsReader {
  return { list: (signal) => domainServices.products.list<unknown>(signal ? { signal } : {}) }
}

export function useProductsResource(
  getReader: () => ProductsReader = createProductionProductsReader,
): ResourceQuery<unknown> {
  return useListResource(['products', 'list'], (signal) => getReader().list(signal))
}
