import { describe, expect, it, vi } from 'vitest'
import { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { createAuthService } from '@/auth/authService'
import { createLogger, createSilentLogger } from '@/lib/logger'
import type { ApiRequest, ApiTransport } from '@/api/types'

const BASE_URL = 'https://api.alalamia.invalid/v1'

function buildClient(transport: ApiTransport, logger = createSilentLogger()): ApiClient {
  return new ApiClient({ baseUrl: BASE_URL, transport, logger })
}

describe('authentication without a documented contract', () => {
  const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
  const service = createAuthService(buildClient(transport))

  it('rejects every operation before any network access', async () => {
    await expect(service.signIn({ user: 'x', password: 'y' })).rejects.toMatchObject({ kind: 'contract' })
    await expect(service.refresh({})).rejects.toMatchObject({ kind: 'contract' })
    await expect(service.loadSession()).rejects.toMatchObject({ kind: 'contract' })
    await expect(service.signOut()).rejects.toMatchObject({ kind: 'contract' })

    expect(transport).not.toHaveBeenCalled()
    expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled()
  })

  it('never writes credentials or tokens to storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')

    await expect(service.signIn({ user: 'x', password: 'hunter2' })).rejects.toBeTruthy()

    expect(setItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
  })

  it('never logs the sign-in payload', async () => {
    const entries: unknown[] = []
    const logger = createLogger({ level: 'debug', sink: (_level, _message, meta) => entries.push(meta) })
    const loggingService = createAuthService(buildClient(transport, logger))

    await expect(
      loggingService.signIn({ user: 'admin', password: 'hunter2', token: 'token-value' }),
    ).rejects.toBeTruthy()

    const serialized = JSON.stringify(entries)
    expect(serialized).not.toContain('hunter2')
    expect(serialized).not.toContain('token-value')
  })
})

describe('authentication with an explicitly provided contract', () => {
  const contracts: ContractRegistry = {
    'auth.login': { method: 'POST', path: '/auth/session' },
    'auth.me': { method: 'GET', path: '/auth/session' },
  }

  it('forwards the payload unchanged and returns the raw response', async () => {
    const captured: ApiRequest[] = []
    const transport: ApiTransport = async (request) => {
      captured.push(request)
      return { status: 200, data: { opaque: true }, headers: {} }
    }
    const service = createAuthService(buildClient(transport), contracts)
    const payload = { identity: 'a', secret: 'b' }

    const response = await service.signIn(payload)

    expect(response).toEqual({ opaque: true })
    expect(captured[0]?.method).toBe('POST')
    expect(captured[0]?.path).toBe(`${BASE_URL}/auth/session`)
    expect(captured[0]?.body).toEqual(payload)
  })

  it('still rejects operations that are not registered', async () => {
    const transport = vi.fn<ApiTransport>(async () => ({ status: 200, data: null, headers: {} }))
    const service = createAuthService(buildClient(transport), contracts)

    await expect(service.refresh({})).rejects.toMatchObject({ kind: 'contract' })
    await expect(service.signOut()).rejects.toMatchObject({ kind: 'contract' })
    expect(transport).not.toHaveBeenCalled()
  })
})
