import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { ApiError } from '@/api/errors'
import { useResourceQuery, type ResourceQuery } from '@/queries/useResourceQuery'
import type { ResourceState } from '@/resources/types'

function mountResource<T>(
  fetcher: () => Promise<T>,
  options: { maxRetries?: number; onAuthFailure?: (status: number) => void } = {},
): { state: () => ResourceState<T>; refresh: () => Promise<unknown>; unmount: () => void } {
  let resource: ResourceQuery<T> | undefined

  const Host = defineComponent({
    setup() {
      resource = useResourceQuery<T>({
        key: ['test', 'resource'],
        fetcher,
        retryDelayMs: 0,
        maxRetries: options.maxRetries ?? 0,
        ...(options.onAuthFailure ? { onAuthFailure: options.onAuthFailure } : {}),
      })
      return () => h('div')
    },
  })

  const wrapper = mount(Host, {
    global: {
      plugins: [createPinia(), [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]],
    },
  })

  return {
    state: () => resource!.state.value,
    refresh: () => resource!.refresh(),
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
    const fetcher = vi.fn(async () => {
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

  it('can refresh a ready resource', async () => {
    const fetcher = vi.fn(async () => [1])
    const resource = mountResource(fetcher)

    await vi.waitFor(() => expect(resource.state().status).toBe('ready'))
    await resource.refresh()

    expect(fetcher).toHaveBeenCalledTimes(2)
    resource.unmount()
  })
})
