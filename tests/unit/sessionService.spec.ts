import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import { ApiError } from '@/api/errors'
import { createAuthService } from '@/auth/authService'
import { createMemoryVault, createSessionVault, type SessionVault } from '@/auth/sessionVault'
import { SessionService } from '@/auth/sessionService'
import { getAccessToken, setAccessToken } from '@/auth/tokenHolder'
import { createSilentLogger } from '@/lib/logger'
import type { ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid'

const loginBody = (suffix: string) => ({
  access_token: `access-${suffix}`,
  token_type: 'Bearer',
  expires_at: '2026-12-01T11:07:32+00:00',
  channel: 'business',
  user: { id: '01user', name: 'Local Agent', email: 'agent@example.invalid', username: 'local.agent' },
  refresh_token: `refresh-${suffix}`,
  refresh_expires_at: '2026-12-31T10:57:32+00:00',
})

const meBody = {
  data: {
    id: '01user',
    name: 'Local Agent',
    email: 'agent@example.invalid',
    username: 'local.agent',
    channel: 'business',
    roles: [],
    permissions: ['conversations.read'],
    memberships: { tenants: [], stores: [] },
  },
}

function buildService(
  transport: ApiTransport,
  vault: SessionVault = createMemoryVault(),
): SessionService {
  const client = new ApiClient({ baseUrl: BASE_URL, transport, logger: createSilentLogger() })
  return new SessionService(createAuthService(client), vault)
}

const okTransport = (body: unknown): ApiTransport => async () => ({ status: 200, data: body, headers: {} })

describe('session service', () => {
  it('keeps the access token in memory and stores only the refresh token', async () => {
    const vault = createMemoryVault()
    const service = buildService(
      async (request) => ({ status: 200, data: request.path.endsWith('/auth/me') ? meBody : loginBody('1'), headers: {} }),
      vault,
    )

    const established = await service.signIn('agent@example.invalid', 'secret')

    expect(established.grants.permissions).toEqual(['conversations.read'])
    expect(established.persisted).toBe(true)
    expect(getAccessToken()).toBe('access-1')
    expect(vault.peek()).toBe('refresh-1')
    expect(JSON.stringify(window.localStorage)).toBe('{}')
    setAccessToken(null)
  })

  it('restores a session by rotating the stored refresh token', async () => {
    const vault = createMemoryVault()
    await vault.save('refresh-old')
    const service = buildService(
      async (request) => ({
        status: 200,
        data: request.path.endsWith('/auth/refresh') ? loginBody('2') : meBody,
        headers: {},
      }),
      vault,
    )

    const restored = await service.restore()

    expect(restored?.grants.user.id).toBe('01user')
    expect(vault.peek()).toBe('refresh-2')
    expect(getAccessToken()).toBe('access-2')
    setAccessToken(null)
  })

  it('drops the stored token when the backend rejects the refresh', async () => {
    const vault = createMemoryVault()
    await vault.save('refresh-revoked')
    const service = buildService(async () => {
      throw new ApiError({ kind: 'http', status: 401, message: 'the provided token was already used' })
    }, vault)

    await expect(service.restore()).resolves.toBeNull()
    expect(vault.peek()).toBeNull()
  })

  it('signs in without persistence when the vault is unavailable', async () => {
    const service = buildService(
      async (request) => ({ status: 200, data: request.path.endsWith('/auth/me') ? meBody : loginBody('3'), headers: {} }),
      createSessionVault(),
    )

    const established = await service.signIn('agent@example.invalid', 'secret')

    expect(established.persisted).toBe(false)
    expect(getAccessToken()).toBe('access-3')
    expect(window.localStorage.length).toBe(0)
    setAccessToken(null)
  })

  it('clears memory and the vault on sign-out even when the server call fails', async () => {
    const vault = createMemoryVault()
    await vault.save('refresh-4')
    setAccessToken('access-4')
    const service = buildService(async () => {
      throw new ApiError({ kind: 'network', message: 'offline' })
    }, vault)

    await service.signOut()

    expect(getAccessToken()).toBeNull()
    expect(vault.peek()).toBeNull()
  })

  it('never calls restore without a stored token', async () => {
    const transport = vi.fn(okTransport(meBody))
    const service = buildService(transport as unknown as ApiTransport)

    await expect(service.restore()).resolves.toBeNull()
    expect(transport).not.toHaveBeenCalled()
  })
})
