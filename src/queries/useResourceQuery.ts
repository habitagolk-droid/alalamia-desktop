import { computed, onScopeDispose, watch, type ComputedRef } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { isRetryable } from '@/operations/retry'
import { useNetworkState } from '@/composables/useNetworkState'
import {
  classifyResourceFailure,
  isEmptyResource,
  statusForFailure,
  type ResourceState,
} from '@/resources/types'

export interface ResourceQueryOptions<T> {
  key: readonly unknown[]
  fetcher: (signal?: AbortSignal) => Promise<T>
  enabled?: boolean
  /** Attempts after the first failure. Only transient read failures are retried. */
  maxRetries?: number
  retryDelayMs?: number
  staleTimeMs?: number
  /** Abort an in-flight read when the owning component/scope is disposed. */
  cancelOnDispose?: boolean
  onAuthFailure?: (httpStatus: number) => void
}

export interface ResourceQuery<T> {
  state: ComputedRef<ResourceState<T>>
  isFetching: ComputedRef<boolean>
  refresh: () => Promise<void>
  cancel: () => Promise<void>
}

/**
 * Read-only resource binding shared by every module view.
 *
 * It never retries `contract`, `not-configured`, auth, or client errors, so an
 * unregistered endpoint fails once and surfaces as a blocked view instead of looping.
 * Authentication failures are reported to the caller (the session store) and never
 * mutate permissions here. Leaving a view cancels its in-flight read so a stale
 * response cannot overwrite a newer one.
 */
export function useResourceQuery<T>(options: ResourceQueryOptions<T>): ResourceQuery<T> {
  const maxRetries = options.maxRetries ?? 2
  const retryDelay = options.retryDelayMs ?? 500
  const client = useQueryClient()

  const query = useQuery({
    queryKey: options.key,
    queryFn: ({ signal }) => options.fetcher(signal),
    enabled: options.enabled ?? true,
    retry: (failureCount, error) => failureCount < maxRetries && isRetryable('GET', error),
    retryDelay: (attemptIndex) => Math.min(4_000, retryDelay * 2 ** attemptIndex),
    staleTime: options.staleTimeMs ?? 30_000,
    refetchOnWindowFocus: false,
  })

  const cancel = (): Promise<void> => client.cancelQueries({ queryKey: options.key })

  if (options.cancelOnDispose !== false) {
    onScopeDispose(() => {
      void cancel()
    })
  }

  const { online } = useNetworkState()
  watch(
    () => online.value,
    (isOnline, wasOnline) => {
      if (isOnline !== true || wasOnline !== false) return
      const error = query.error.value
      if (error === null || error === undefined) return
      if (!classifyResourceFailure(error).retryable) return
      void query.refetch().catch(() => {
        // The reconnect attempt is best effort; `state` still reports the failure.
      })
    },
  )

  watch(
    () => query.error.value,
    (error) => {
      if (!error || !options.onAuthFailure) return
      const failure = classifyResourceFailure(error)
      if (failure.status === 401 || failure.status === 403) options.onAuthFailure(failure.status)
    },
    { immediate: true },
  )

  const state = computed<ResourceState<T>>(() => {
    const error = query.error.value
    const failure = error ? classifyResourceFailure(error) : null

    if (failure) return { status: statusForFailure(failure), data: null, failure }
    if (query.isPending.value) return { status: 'loading', data: null, failure: null }

    const data = (query.data.value ?? null) as T | null
    if (data === null || isEmptyResource(data)) return { status: 'empty', data, failure: null }
    return { status: 'ready', data, failure: null }
  })

  return {
    state,
    isFetching: computed(() => query.isFetching.value),
    refresh: async () => {
      try {
        await query.refetch()
      } catch {
        // Failures are already reflected in `state.failure`; never surface an unhandled rejection.
      }
    },
    cancel,
  }
}
