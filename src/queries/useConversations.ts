import { computed, type Ref } from 'vue'
import { useListResource } from './useListResource'
import type { ResourceQuery } from './useResourceQuery'

export interface ConversationQuery {
  status?: string | undefined
  search?: string | undefined
  per_page?: number | undefined
}

/**
 * Store-scoped conversation list. The query key includes the store so switching stores
 * refetches instead of showing another store's rows.
 */
export function useConversationsResource(
  storeId: Ref<string | null>,
  filters: () => ConversationQuery,
  list: (storeId: string, query: ConversationQuery) => Promise<unknown>,
): ResourceQuery<unknown> {
  const key = computed(() => ['conversations', 'list', storeId.value, filters()] as const)
  const enabled = computed(() => storeId.value !== null)

  return useListResource(key.value, () => {
    const store = storeId.value
    if (store === null) {
      return Promise.reject(new Error('no_active_store'))
    }
    return list(store, filters())
  }, { enabled: enabled.value })
}
