import { ApiError } from '@/api/errors'
import type { HttpMethod } from '@/api/types'

export interface RetryPolicy {
  readonly maxAttempts: number
  readonly baseDelayMs: number
  readonly maxDelayMs: number
  readonly jitterRatio: number
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = Object.freeze({
  maxAttempts: 3,
  baseDelayMs: 300,
  maxDelayMs: 5_000,
  jitterRatio: 0.2,
})

export interface RetryInfo {
  readonly attempt: number
  readonly delayMs: number
  readonly error: unknown
}

export interface RetryOptions {
  readonly method: HttpMethod
  readonly policy?: Partial<RetryPolicy>
  readonly signal?: AbortSignal
  readonly sleep?: (ms: number) => Promise<void>
  readonly random?: () => number
  readonly onRetry?: (info: RetryInfo) => void
}

/**
 * Only idempotent reads may be retried. Writes are never retried automatically, and
 * client/contract/parse errors are never retried because a second attempt cannot fix
 * them and could duplicate a side effect.
 */
export function isRetryable(method: HttpMethod, error: unknown): boolean {
  if (method !== 'GET') return false
  if (!(error instanceof ApiError)) return false
  if (error.kind === 'network' || error.kind === 'timeout') return true
  if (error.kind === 'http') {
    const status = error.status
    return status === 429 || (status !== undefined && status >= 500)
  }
  return false
}

export function computeRetryDelay(
  policy: RetryPolicy,
  failedAttempt: number,
  random: () => number = Math.random,
): number {
  const exponential = policy.baseDelayMs * 2 ** Math.max(0, failedAttempt - 1)
  const capped = Math.min(policy.maxDelayMs, exponential)
  const jitter = Math.max(0, Math.min(1, policy.jitterRatio))
  const factor = 1 + (random() * 2 - 1) * jitter
  return Math.max(0, Math.round(capped * factor))
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const policy: RetryPolicy = { ...DEFAULT_RETRY_POLICY, ...(options.policy ?? {}) }
  const maxAttempts = Math.max(1, Math.floor(policy.maxAttempts))
  const sleep = options.sleep ?? defaultSleep
  const random = options.random ?? Math.random

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    throwIfAborted(options.signal)
    try {
      return await operation(attempt)
    } catch (error) {
      if (attempt >= maxAttempts || !isRetryable(options.method, error)) {
        throw error
      }
      const delayMs = computeRetryDelay(policy, attempt, random)
      options.onRetry?.({ attempt, delayMs, error })
      await sleepWithSignal(delayMs, options.signal, sleep)
    }
  }

  throw new ApiError({ kind: 'network', message: 'Retry loop exhausted without a result.' })
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) {
    throw new ApiError({ kind: 'aborted', message: 'Operation was cancelled.' })
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function sleepWithSignal(
  ms: number,
  signal: AbortSignal | undefined,
  sleep: (ms: number) => Promise<void>,
): Promise<void> {
  throwIfAborted(signal)
  if (signal === undefined) return sleep(ms)

  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      signal.removeEventListener('abort', onAbort)
      reject(new ApiError({ kind: 'aborted', message: 'Operation was cancelled.' }))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    sleep(ms).then(
      () => {
        signal.removeEventListener('abort', onAbort)
        resolve()
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}
