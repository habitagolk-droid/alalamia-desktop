import { useSessionStore } from '@/stores/session'
import { useResourceQuery, type ResourceQuery } from './useResourceQuery'

/**
 * Shared list binding for module views: one place maps 401/403 onto the session store,
 * so no module decides for itself what an auth failure means.
 */
export function useListResource<T>(
  key: readonly unknown[],
  list: (signal?: AbortSignal) => Promise<T>,
  options: { enabled?: boolean } = {},
): ResourceQuery<T> {
  const session = useSessionStore()

  return useResourceQuery<T>({
    key,
    fetcher: list,
    ...(options.enabled === undefined ? {} : { enabled: options.enabled }),
    onAuthFailure: (status) => {
      session.handleApiFailure(status)
    },
  })
}
