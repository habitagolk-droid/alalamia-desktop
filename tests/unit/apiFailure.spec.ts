import { describe, expect, it } from 'vitest'
import { ApiError, reasonForStatus } from '@/api/errors'
import { describeFailureBody } from '@/api/client'

describe('api error taxonomy', () => {
  it('maps every status family to a stable reason', () => {
    expect(reasonForStatus(401)).toBe('unauthorized')
    expect(reasonForStatus(403)).toBe('forbidden')
    expect(reasonForStatus(404)).toBe('not-found')
    expect(reasonForStatus(409)).toBe('conflict')
    expect(reasonForStatus(422)).toBe('validation')
    expect(reasonForStatus(429)).toBe('throttled')
    expect(reasonForStatus(500)).toBe('server')
    expect(reasonForStatus(503)).toBe('server')
    expect(reasonForStatus(418)).toBe('unexpected')
    expect(reasonForStatus(undefined)).toBeNull()
  })

  it('only reports a reason for http failures', () => {
    expect(new ApiError({ kind: 'network', message: 'x' }).reason).toBeNull()
    expect(new ApiError({ kind: 'http', status: 403, message: 'x' }).reason).toBe('forbidden')
  })

  it('reads the backend error code and validation map without trusting extra keys', () => {
    const described = describeFailureBody(
      {
        error: { code: 'validation_failed', message: 'The given data was invalid.' },
        errors: { email: ['The email field is required.'], priority: 'unknown' },
        secret: 'must be ignored',
      },
      { 'x-request-id': 'req-1' },
    )

    expect(described.errorCode).toBe('validation_failed')
    expect(described.message).toBe('The given data was invalid.')
    expect(described.fieldErrors).toEqual({
      email: ['The email field is required.'],
      priority: ['unknown'],
    })
    expect(described.requestId).toBe('req-1')
    expect(JSON.stringify(described)).not.toContain('must be ignored')
  })

  it('treats a non-JSON gateway body as carrying no detail', () => {
    expect(describeFailureBody('<html>502 Bad Gateway</html>')).toEqual({})
    expect(describeFailureBody(null)).toEqual({})
  })

  it('exposes the code through the error instance', () => {
    const error = new ApiError({
      kind: 'http',
      status: 404,
      message: 'Store integration unavailable.',
      details: { errorCode: 'store_integration_unavailable' },
    })
    expect(error.errorCode).toBe('store_integration_unavailable')
    expect(error.reason).toBe('not-found')
  })
})
