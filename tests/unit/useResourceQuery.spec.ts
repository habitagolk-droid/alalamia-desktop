import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { ApiError } from '@/api/errors'
import { useResourceQuery, type ResourceQuery } from '@/queries/useResourceQuery'
import type { ResourceState } from '@/resources/types'

function mountResource<T>(
  fetcher: (signal?: AbortSignal) => Promise<T>,
  options: {
    maxRetries?: number
    onAuthFailure?: (status: number) => void
    client?: QueryClient
    key?: readonly unknown[]
  } = {},
): {
  state: () => ResourceState<T>
  refresh: () => Promise<unknown>
  client: QueryClient
  unmount: () => void
} {
  let resource: ResourceQuery<T> | undefined
  const key = options.key ?? ['test', 'resource']

  const Host = defineComponent({
    setup() {
      resource = useResourceQuery<T>({
        key,
        fetcher,
        retryDelayMs: 0,
        maxRetries: options.maxRetries ?? 0,
        ...(options.onAuthFailure ? { onAuthFailure: options.onAuthFailure } : {}),
      })
      return () => h('div')
    },
  })

  const client = options.client ?? new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(Host, {
    global: { plugins: [createPinia(), [VueQueryPlugin, { queryClient: client }]] },
  })

  return {
    state: () => resource!.state.value,
    refresh: () => resource!.refresh(),
    client,
    unmount: () => wrapper.unmount(),
  }
}

describe('useResourceQuery', () => {
  it('reports ready data for a non-empty collection', async () => {
    const resource = mountResource(async () => [{ id: 1 }])

    await vi.waitFor(() => expect(resource.state().status).toBe('ready'))
    expect(resource.state().data).toEqual([{ id: 1 }])
    expect(resource.state().failure).toBeNull()
    resource.unmount()
  })

  it('reports empty for an empty collection', async () => {
    const resource = mountResource(async () => [])

    await vi.waitFor(() => expect(resource.state().status).toBe('empty'))
    resource.unmount()
  })

  it('stops at the first contract failure and surfaces a blocked state', async () => {
    const fetcher = vi.fn(async (_signal?: AbortSignal) => {
      throw new ApiError({ kind: 'contract', message: 'No verified API contract registered for "orders.list".' })
    })
    const resource = mountResource(fetcher, { maxRetries: 3 })

    await vi.waitFor(() => expect(resource.state().status).toBe('blocked'))
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(resource.state().failure?.retryable).toBe(false)
    resource.unmount()
  })

  it('surfaces auth states and reports the failure to the session owner once', async () => {
    const onAuthFailure = vi.fn()
    const fetcher = vi.fn(async () => {
      throw new ApiError({ kind: 'http', status: 401, message: 'unauthorized' })
    })
    const resource = mountResource(fetcher, { maxRetries: 3, onAuthFailure })

    await vi.waitFor(() => expect(resource.state().status).toBe('auth'))
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(onAuthFailure).toHaveBeenCalledWith(401)
    expect(onAuthFailure).toHaveBeenCalledTimes(1)
    resource.unmount()
  })

  it('retries transient read failures until the retry budget is spent', async () => {
    const fetcher = vi.fn(async () => {
      throw new ApiError({ kind: 'network', message: 'offline' })
    })
    const resource = mountResource(fetcher, { maxRetries: 2 })

    await vi.waitFor(() => expect(resource.state().status).toBe('error'), { timeout: 3_000 })
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(resource.state().failure?.retryable).toBe(true)
    resource.unmount()
  })

  it('forwards the abort signal and does not retry a cancelled read', async () => {
    let received: AbortSignal | undefined
    const fetcher = vi.fn(
      (signal?: AbortSignal) =>
        new Promise<unknown>((_resolve, reject) => {
          received = signal
          signal?.addEventListener('abort', () => {
            reject(new ApiError({ kind: 'aborted', message: 'aborted' }))
          })
        }),
    )
    const resource = mountResource(fetcher, { maxRetries: 3 })

    await vi.waitFor(() => expect(received).toBeDefined())
    await resource.client.cancelQueries({ queryKey: ['test', 'resource'] })
    await new Promise((resolve) => setTimeout(resolve, 150))

    // TanStack reverts a cancelled query instead of surfacing an error, so the important
    // guarantees are: the fetch received a signal, it was aborted, and nothing retried.
    expect(received?.aborted).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(1)
    resource.unmount()
  })

  it('aborts an in-flight read when its scope is disposed', async () => {
    let received: AbortSignal | undefined
    const fetcher = vi.fn(
      (signal?: AbortSignal) => new Promise<unknown>(() => { received = signal }),
    )
    const resource = mountResource(fetcher)

    await vi.waitFor(() => expect(received).toBeDefined())
    resource.unmount()

    await vi.waitFor(() => expect(received?.aborted).toBe(true))
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('deduplicates concurrent consumers of the same query key', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const fetcher = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
      return [{}]
    })

    const first = mountResource(fetcher, { client, key: ['shared', 'list'] })
    const second = mountResource(fetcher, { client, key: ['shared', 'list'] })

    await vi.waitFor(() => expect(first.state().status).toBe('ready'))
    await vi.waitFor(() => expect(second.state().status).toBe('ready'))
    expect(fetcher).toHaveBeenCalledTimes(1)

    first.unmount()
    second.unmount()
  })

  it('never rejects when a refresh fails', async () => {
    let attempt = 0
    const fetcher = vi.fn(async () => {
      attempt += 1
      if (attempt === 1) return [1]
      throw new ApiError({ kind: 'parse', message: 'bad payload' })
    })
    const resource = mountResource(fetcher)

    await vi.waitFor(() => expect(resource.state().status).toBe('ready'))
    await expect(resource.refresh()).resolves.toBeUndefined()
    await vi.waitFor(() => expect(resource.state().status).toBe('error'))
    resource.unmount()
  })

  it('can refresh a ready resource', async () => {
    const fetcher = vi.fn(async () => [1])
    const resource = mountResource(fetcher)

    await vi.waitFor(() => expect(resource.state().status).toBe('ready'))
    await resource.refresh()

    expect(fetcher).toHaveBeenCalledTimes(2)
    resource.unmount()
  })
})
