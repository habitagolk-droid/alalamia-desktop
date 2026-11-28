import { describe, expect, it, vi } from 'vitest'
import { REDACTED, REDACTED_URL, redact, redactUrl } from '@/lib/redaction'
import { createLogger } from '@/lib/logger'

describe('redact', () => {
  it('masks credentials, tokens and passwords at any depth', () => {
    const result = redact({
      user: 'ali',
      password: 'hunter2',
      nested: { accessToken: 'abc', apiKey: 'key-1', safe: 'visible' },
      list: [{ authorization: 'Bearer xyz' }],
    }) as {
      user: unknown
      password: unknown
      nested: Record<string, unknown>
      list: Array<Record<string, unknown>>
    }

    expect(result.password).toBe(REDACTED)
    expect(result.nested.accessToken).toBe(REDACTED)
    expect(result.nested.apiKey).toBe(REDACTED)
    expect(result.nested.safe).toBe('visible')
    expect(result.list[0]?.authorization).toBe(REDACTED)
    expect(result.user).toBe('ali')
  })

  it('keeps primitive values and does not mutate the input', () => {
    const input = { token: 'secret', count: 2, flag: true, nothing: null }
    const snapshot = { ...input }
    const result = redact(input) as Record<string, unknown>

    expect(result).toEqual({ token: REDACTED, count: 2, flag: true, nothing: null })
    expect(input).toEqual(snapshot)
  })

  it('survives circular references and very deep objects', () => {
    const circular: Record<string, unknown> = { name: 'root' }
    circular.self = circular

    const deep = { a: { b: { c: { d: { e: { f: { g: { h: 1 } } } } } } } }

    expect(() => redact(circular)).not.toThrow()
    expect(JSON.stringify(redact(circular))).toContain('[CIRCULAR]')
    expect(JSON.stringify(redact(deep))).toContain('[TRUNCATED]')
  })

  it('strips query strings and credentials from urls', () => {
    expect(redactUrl('https://user:pass@example.com/orders?token=abc&email=a@b.c')).toBe(
      'https://example.com/orders',
    )
    expect(redactUrl('https://example.com/orders#access_token=abc')).toBe(
      'https://example.com/orders',
    )
    expect(redactUrl('not-a-url')).toBe(REDACTED_URL)
  })

  it('masks secrets embedded inside string values', () => {
    const result = redact({
      endpoint: 'https://api.example.com/orders?token=abc#access_token=xyz',
      header: 'Bearer abcdefghijklmnop',
      raw: 'token=abc&page=2',
    }) as Record<string, string>

    expect(result.endpoint).toBe('https://api.example.com/orders')
    expect(result.header).toBe(`Bearer ${REDACTED}`)
    expect(result.raw).toBe(`token=${REDACTED}&page=2`)
  })
})

describe('logger', () => {
  it('never forwards sensitive metadata to the sink', () => {
    const sink = vi.fn()
    const logger = createLogger({ level: 'debug', sink })

    logger.warn('api.request', {
      path: 'https://api.example.com/orders',
      token: 'super-secret-token',
      nested: { password: 'p@ss', authorization: 'Bearer abc' },
    })

    expect(sink).toHaveBeenCalledTimes(1)
    const forwarded = JSON.stringify(sink.mock.calls[0])
    expect(forwarded).not.toContain('super-secret-token')
    expect(forwarded).not.toContain('p@ss')
    expect(forwarded).not.toContain('Bearer abc')
    expect(forwarded).toContain('https://api.example.com/orders')
  })

  it('drops entries below the configured level', () => {
    const sink = vi.fn()
    const logger = createLogger({ level: 'warn', sink })

    logger.debug('ignored')
    logger.info('ignored too')
    logger.error('kept')

    expect(sink).toHaveBeenCalledTimes(1)
    expect(sink.mock.calls[0]?.[0]).toBe('error')
  })
})
