import { describe, expect, it } from 'vitest'
import { ApiClient } from '@/api/client'
import { createAuthService } from '@/auth/authService'
import { createMemoryVault } from '@/auth/sessionVault'
import { SessionService } from '@/auth/sessionService'
import { createSilentLogger } from '@/lib/logger'
import type { ApiTransport } from '@/api/types'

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

const refreshBody = (token: string) => ({
  access_token: 'access-new',
  token_type: 'Bearer',
  expires_at: '2026-12-01T12:00:00+00:00',
  channel: 'business',
  user: { id: '01user', name: 'Local Agent', email: 'agent@example.invalid', username: 'local.agent' },
  refresh_token: token,
  refresh_expires_at: '2026-12-31T10:57:32+00:00',
})

describe('session restore concurrency', () => {
  it('rotates the refresh token once when several callers restore at boot', async () => {
    let refreshCalls = 0
    const vault = createMemoryVault()
    await vault.save('refresh-stored')

    const transport: ApiTransport = async (request) => {
      if (request.path.endsWith('/auth/refresh')) {
        refreshCalls += 1
        // A second rotation with the same token would be rejected by the backend; the client
        // must never send it twice.
        await new Promise((resolve) => setTimeout(resolve, 10))
        return { status: 200, data: refreshBody('refresh-rotated'), headers: {} }
      }
      return { status: 200, data: meBody, headers: {} }
    }

    const service = new SessionService(
      createAuthService(new ApiClient({ baseUrl: 'https://api.alalamia.invalid', transport, logger: createSilentLogger() })),
      vault,
    )

    const [first, second, third] = await Promise.all([service.restore(), service.restore(), service.restore()])

    expect(refreshCalls).toBe(1)
    expect(first?.grants.permissions).toEqual(['conversations.read'])
    expect(second).toBe(first)
    expect(third).toBe(first)
    expect(vault.peek()).toBe('refresh-rotated')
  })

  it('drops the stored token when the backend rejects the rotation', async () => {
    const vault = createMemoryVault()
    await vault.save('refresh-stale')

    const transport: ApiTransport = async () => ({
      status: 401,
      data: { error: { code: 'invalid_refresh_token' } },
      headers: {},
    })

    const service = new SessionService(
      createAuthService(new ApiClient({ baseUrl: 'https://api.alalamia.invalid', transport, logger: createSilentLogger() })),
      vault,
    )

    await expect(service.restore()).resolves.toBeNull()
    expect(vault.peek()).toBeNull()
  })
})
