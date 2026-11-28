import { describe, expect, it } from 'vitest'
import {
  API_BASE_URL_ENV,
  API_TIMEOUT_ENV,
  DEFAULT_TIMEOUT_MS,
  MAX_TIMEOUT_MS,
  MIN_TIMEOUT_MS,
  readApiEnv,
} from '@/api/config'

describe('readApiEnv', () => {
  it('returns an unconfigured, issue-free state when nothing is set', () => {
    const config = readApiEnv({})
    expect(config.baseUrl).toBeNull()
    expect(config.timeoutMs).toBe(DEFAULT_TIMEOUT_MS)
    expect(config.issues).toEqual([])
  })

  it('accepts an https base url and removes trailing slashes', () => {
    const config = readApiEnv({ [API_BASE_URL_ENV]: '  https://api.alalamia.example/v1/ ' })
    expect(config.baseUrl).toBe('https://api.alalamia.example/v1')
    expect(config.issues).toEqual([])
  })

  it('rejects malformed and non-http base urls without throwing', () => {
    const malformed = readApiEnv({ [API_BASE_URL_ENV]: 'api.alalamia.example' })
    expect(malformed.baseUrl).toBeNull()
    expect(malformed.issues).toHaveLength(1)

    const wrongProtocol = readApiEnv({ [API_BASE_URL_ENV]: 'ftp://api.alalamia.example' })
    expect(wrongProtocol.baseUrl).toBeNull()
    expect(wrongProtocol.issues).toHaveLength(1)
  })

  it('rejects insecure remote transports and embedded credentials', () => {
    const remoteHttp = readApiEnv({ [API_BASE_URL_ENV]: 'http://api.alalamia.example' })
    expect(remoteHttp.baseUrl).toBeNull()
    expect(remoteHttp.issues).toHaveLength(1)

    const credentials = readApiEnv({
      [API_BASE_URL_ENV]: 'https://user:pass@api.alalamia.example',
    })
    expect(credentials.baseUrl).toBeNull()
    expect(credentials.issues).toHaveLength(1)

    const local = readApiEnv({ [API_BASE_URL_ENV]: 'http://localhost:8787' })
    expect(local.baseUrl).toBe('http://localhost:8787')
    expect(local.issues).toEqual([])
  })

  it('validates the timeout range and falls back to the default', () => {
    expect(readApiEnv({ [API_TIMEOUT_ENV]: '5000' }).timeoutMs).toBe(5000)
    expect(readApiEnv({ [API_TIMEOUT_ENV]: 'abc' }).timeoutMs).toBe(DEFAULT_TIMEOUT_MS)
    expect(readApiEnv({ [API_TIMEOUT_ENV]: '10' }).issues).toHaveLength(1)
    expect(readApiEnv({ [API_TIMEOUT_ENV]: String(MAX_TIMEOUT_MS + 1) }).issues).toHaveLength(1)
    expect(readApiEnv({ [API_TIMEOUT_ENV]: String(MIN_TIMEOUT_MS) }).timeoutMs).toBe(MIN_TIMEOUT_MS)
  })
})
