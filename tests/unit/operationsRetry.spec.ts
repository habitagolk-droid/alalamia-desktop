import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { computeRetryDelay, isRetryable, withRetry } from '@/operations/retry'

const http = (status: number): ApiError => new ApiError({ kind: 'http', status, message: 'http' })
const network = (): ApiError => new ApiError({ kind: 'network', message: 'network' })
const timeout = (): ApiError => new ApiError({ kind: 'timeout', message: 'timeout' })
const contract = (): ApiError => new ApiError({ kind: 'contract', message: 'contract' })
const aborted = (): ApiError => new ApiError({ kind: 'aborted', message: 'aborted' })

describe('retry classification', () => {
  it('retries transient failures on idempotent GET requests only', () => {
    expect(isRetryable('GET', network())).toBe(true)
    expect(isRetryable('GET', timeout())).toBe(true)
    expect(isRetryable('GET', http(500))).toBe(true)
    expect(isRetryable('GET', http(429))).toBe(true)

    expect(isRetryable('POST', network())).toBe(false)
    expect(isRetryable('PUT', http(500))).toBe(false)
    expect(isRetryable('PATCH', timeout())).toBe(false)
    expect(isRetryable('DELETE', network())).toBe(false)

    expect(isRetryable('GET', http(400))).toBe(false)
    expect(isRetryable('GET', http(404))).toBe(false)
    expect(isRetryable('GET', contract())).toBe(false)
    expect(isRetryable('GET', aborted())).toBe(false)
    expect(isRetryable('GET', new Error('unknown'))).toBe(false)
  })
})

describe('retry delay', () => {
  const policy = { maxAttempts: 5, baseDelayMs: 100, maxDelayMs: 1_000, jitterRatio: 0 }

  it('grows exponentially and caps at the maximum', () => {
    expect(computeRetryDelay(policy, 1, () => 0.5)).toBe(100)
    expect(computeRetryDelay(policy, 2, () => 0.5)).toBe(200)
    expect(computeRetryDelay(policy, 3, () => 0.5)).toBe(400)
    expect(computeRetryDelay(policy, 5, () => 0.5)).toBe(1_000)
  })

  it('applies bounded jitter', () => {
    const jittered = { ...policy, jitterRatio: 0.2 }
    expect(computeRetryDelay(jittered, 1, () => 1)).toBe(120)
    expect(computeRetryDelay(jittered, 1, () => 0)).toBe(80)
  })
})

describe('withRetry', () => {
  it('retries transient GET failures until success and reports each delay', async () => {
    let calls = 0
    const operation = async (): Promise<string> => {
      calls += 1
      if (calls < 3) throw network()
      return 'ok'
    }
    const sleep = vi.fn(async (_ms: number) => {})
    const delays: number[] = []

    const result = await withRetry(operation, {
      method: 'GET',
      sleep,
      random: () => 0.5,
      onRetry: ({ delayMs }) => delays.push(delayMs),
    })

    expect(result).toBe('ok')
    expect(calls).toBe(3)
    expect(delays).toEqual([300, 600])
    expect(sleep).toHaveBeenNthCalledWith(1, 300)
    expect(sleep).toHaveBeenNthCalledWith(2, 600)
  })

  it('stops after the configured number of attempts', async () => {
    let calls = 0
    const operation = async (): Promise<string> => {
      calls += 1
      throw network()
    }

    await expect(
      withRetry(operation, {
        method: 'GET',
        policy: { maxAttempts: 3 },
        sleep: async (_ms: number) => {},
        random: () => 0.5,
      }),
    ).rejects.toMatchObject({ kind: 'network' })

    expect(calls).toBe(3)
  })

  it('never retries writes or non-transient errors', async () => {
    let writes = 0
    const write = async (): Promise<string> => {
      writes += 1
      throw network()
    }
    await expect(
      withRetry(write, { method: 'POST', sleep: async (_ms: number) => {} }),
    ).rejects.toMatchObject({ kind: 'network' })
    expect(writes).toBe(1)

    let contracts = 0
    const brokenContract = async (): Promise<string> => {
      contracts += 1
      throw contract()
    }
    await expect(
      withRetry(brokenContract, { method: 'GET', sleep: async (_ms: number) => {} }),
    ).rejects.toMatchObject({ kind: 'contract' })
    expect(contracts).toBe(1)
  })

  it('aborts before the first attempt without calling the operation', async () => {
    const controller = new AbortController()
    controller.abort()
    let called = false
    const operation = async (): Promise<void> => {
      called = true
    }

    await expect(
      withRetry(operation, {
        method: 'GET',
        signal: controller.signal,
        sleep: async (_ms: number) => {},
      }),
    ).rejects.toMatchObject({ kind: 'aborted' })
    expect(called).toBe(false)
  })

  it('aborts while waiting between attempts', async () => {
    const controller = new AbortController()
    let calls = 0
    const operation = async (): Promise<string> => {
      calls += 1
      throw network()
    }

    const pending = withRetry(operation, {
      method: 'GET',
      signal: controller.signal,
      sleep: () => new Promise<void>(() => {}),
      onRetry: () => controller.abort(),
    })

    await expect(pending).rejects.toMatchObject({ kind: 'aborted' })
    expect(calls).toBe(1)
  })
})
