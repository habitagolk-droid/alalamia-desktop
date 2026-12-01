import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { createAuthService, parseLoginResult, parseSessionGrants, REFRESH_PATH } from '@/auth/authService'
import { createLogger, createSilentLogger } from '@/lib/logger'
import type { ApiRequest, ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid'

const LOGIN_BODY = {
  access_token: 'access-token-value',
  token_type: 'Bearer',
  expires_at: '2026-12-01T11:07:32+00:00',
  channel: 'business',
  user: { id: '01user', name: 'Local Agent', email: 'agent@example.invalid', username: 'local.agent' },
  refresh_token: 'refresh-token-value',
  refresh_expires_at: '2026-12-31T10:57:32+00:00',
}

const ME_BODY = {
  data: {
    id: '01user',
    name: 'Local Agent',
    email: 'agent@example.invalid',
    username: 'local.agent',
    channel: 'business',
    roles: [{ role: 'store-manager', name: 'مدير المتجر', scope_type: 'store', scope_key: '01store' }],
    permissions: ['conversations.read', 'customers.read'],
    memberships: {
      tenants: [{ id: '01tenant', name: 'Tenant', slug: 'tenant' }],
      stores: [{ id: '01store', tenant_id: '01tenant', name: 'Store', slug: 'store' }],
    },
  },
}

function buildClient(transport: ApiTransport, logger = createSilentLogger()): ApiClient {
  return new ApiClient({ baseUrl: BASE_URL, transport, logger })
}

describe('auth contract requests', () => {
  it('posts the documented login body and asks for the desktop payload', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: LOGIN_BODY, headers: {} }
    }

    const result = await createAuthService(buildClient(transport)).signIn({
      email: 'agent@example.invalid',
      password: 'secret-value',
    })

    expect(captured[0]?.method).toBe('POST')
    expect(captured[0]?.path).toBe(`${BASE_URL}/v1/auth/login`)
    expect(captured[0]?.headers).toMatchObject({ 'X-Client-Mode': 'desktop' })
    expect(captured[0]?.body).toEqual({ email: 'agent@example.invalid', password: 'secret-value' })
    expect(result.accessToken).toBe('access-token-value')
    expect(result.refreshToken).toBe('refresh-token-value')
    expect(result.grants.user.id).toBe('01user')
  })

  it('loads /v1/auth/me and keeps the server-provided grants', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: ME_BODY, headers: {} }
    }

    const grants = await createAuthService(buildClient(transport)).loadSession()

    expect(captured[0]?.method).toBe('GET')
    expect(captured[0]?.path).toBe(`${BASE_URL}/v1/auth/me`)
    expect(grants.permissions).toEqual(['conversations.read', 'customers.read'])
    expect(grants.stores.map((store) => store.id)).toEqual(['01store'])
    expect(grants.roles[0]?.role).toBe('store-manager')
  })

  it('posts to the documented logout route', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 204, data: null, headers: {} }
    }

    await createAuthService(buildClient(transport)).signOut()

    expect(captured[0]?.method).toBe('POST')
    expect(captured[0]?.path).toBe(`${BASE_URL}/v1/auth/logout`)
  })

  it('exchanges the refresh token in the body, not as a cookie', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: LOGIN_BODY, headers: {} }
    }

    await createAuthService(buildClient(transport)).refresh('refresh-token-value')

    expect(captured[0]?.method).toBe('POST')
    expect(captured[0]?.path).toBe(`${BASE_URL}${REFRESH_PATH}`)
    expect(captured[0]?.body).toEqual({ refresh_token: 'refresh-token-value' })
  })
})

describe('payload validation', () => {
  it('rejects a login response without a refresh token instead of inventing one', () => {
    const { refresh_token: _ignored, ...withoutRefresh } = LOGIN_BODY
    expect(() => parseLoginResult(withoutRefresh)).toThrowError(/refresh_token/)
  })

  it('rejects a session payload whose permissions are not strings', () => {
    const broken = { data: { ...ME_BODY.data, permissions: [1, 2] } }
    expect(() => parseSessionGrants(broken)).toThrowError(/permissions/)
  })

  it('accepts an empty permission set without inventing grants', () => {
    const empty = { data: { ...ME_BODY.data, permissions: [], roles: [], memberships: { tenants: [], stores: [] } } }
    const grants = parseSessionGrants(empty)
    expect(grants.permissions).toEqual([])
    expect(grants.stores).toEqual([])
  })
})

describe('secrets hygiene', () => {
  const transport: ApiTransport = async () => ({ status: 200, data: LOGIN_BODY, headers: {} })

  it('never writes credentials or tokens to webview storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')

    await createAuthService(buildClient(transport)).signIn({
      email: 'agent@example.invalid',
      password: 'hunter2',
    })

    expect(setItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
  })

  it('never logs the credentials or the tokens', async () => {
    const entries: unknown[] = []
    const logger = createLogger({ level: 'debug', sink: (_level, _message, meta) => entries.push(meta) })

    await createAuthService(buildClient(transport, logger)).signIn({
      email: 'agent@example.invalid',
      password: 'hunter2',
    })

    const serialized = JSON.stringify(entries)
    expect(serialized).not.toContain('hunter2')
    expect(serialized).not.toContain('access-token-value')
    expect(serialized).not.toContain('refresh-token-value')
  })
})
