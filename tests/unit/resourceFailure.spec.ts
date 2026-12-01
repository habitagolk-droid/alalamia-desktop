import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/errors'
import {
  classifyResourceFailure,
  isEmptyResource,
  statusForFailure,
} from '@/resources/types'

describe('resource failure classification', () => {
  it('treats an unverified contract as a permanent, non-retryable block', () => {
    const failure = classifyResourceFailure(new ApiError({ kind: 'contract', message: 'no contract' }))

    expect(failure.kind).toBe('contract')
    expect(failure.retryable).toBe(false)
    expect(statusForFailure(failure)).toBe('blocked')
  })

  it('treats a missing backend configuration as blocked, not as a network error', () => {
    const failure = classifyResourceFailure(new ApiError({ kind: 'not-configured', message: 'no base url' }))

    expect(failure.kind).toBe('not-configured')
    expect(failure.retryable).toBe(false)
    expect(statusForFailure(failure)).toBe('blocked')
  })

  it('separates expired sessions from forbidden operations', () => {
    const expired = classifyResourceFailure(new ApiError({ kind: 'http', status: 401, message: 'unauthorized' }))
    const forbidden = classifyResourceFailure(new ApiError({ kind: 'http', status: 403, message: 'forbidden' }))

    expect(expired.kind).toBe('expired')
    expect(expired.status).toBe(401)
    expect(statusForFailure(expired)).toBe('auth')
    expect(forbidden.kind).toBe('forbidden')
    expect(forbidden.status).toBe(403)
    expect(statusForFailure(forbidden)).toBe('auth')
    expect(expired.retryable).toBe(false)
  })

  it('marks only transient transport failures as retryable', () => {
    const network = classifyResourceFailure(new ApiError({ kind: 'network', message: 'offline' }))
    const timeout = classifyResourceFailure(new ApiError({ kind: 'timeout', message: 'slow' }))
    const parse = classifyResourceFailure(new ApiError({ kind: 'parse', message: 'bad json' }))
    const aborted = classifyResourceFailure(new ApiError({ kind: 'aborted', message: 'cancelled' }))

    expect(network.retryable).toBe(true)
    expect(timeout.retryable).toBe(true)
    expect(parse.retryable).toBe(false)
    expect(aborted.retryable).toBe(false)
    expect(statusForFailure(network)).toBe('error')
    expect(statusForFailure(parse)).toBe('error')
  })

  it('keeps 4xx http failures as generic errors and never retries them', () => {
    const failure = classifyResourceFailure(new ApiError({ kind: 'http', status: 422, message: 'invalid' }))

    expect(failure.kind).toBe('http')
    expect(failure.retryable).toBe(false)
    expect(statusForFailure(failure)).toBe('error')
  })

  it('reads a documented 404 as a named state, not as a server fault', () => {
    const notLinked = classifyResourceFailure(
      new ApiError({
        kind: 'http',
        status: 404,
        message: 'Http 404',
        details: { errorCode: 'store_integration_unavailable' },
      }),
    )
    const other404 = classifyResourceFailure(new ApiError({ kind: 'http', status: 404, message: 'Http 404' }))

    expect(notLinked.kind).toBe('not-linked')
    expect(notLinked.code).toBe('store_integration_unavailable')
    expect(notLinked.retryable).toBe(false)
    expect(statusForFailure(notLinked)).toBe('blocked')
    expect(other404.kind).toBe('http')
    expect(statusForFailure(other404)).toBe('error')
  })

  it('handles non-Api errors without leaking details', () => {
    expect(classifyResourceFailure(new Error('boom')).kind).toBe('unknown')
    expect(classifyResourceFailure('boom').kind).toBe('unknown')
    expect(classifyResourceFailure('boom').retryable).toBe(false)
  })
})

describe('empty resource detection', () => {
  it('treats only empty collections as empty', () => {
    expect(isEmptyResource([])).toBe(true)
    expect(isEmptyResource([1])).toBe(false)
    expect(isEmptyResource({})).toBe(false)
    expect(isEmptyResource(null)).toBe(false)
  })
})
