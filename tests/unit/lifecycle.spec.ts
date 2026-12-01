import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { BROWSER_SETTINGS_KEY } from '@/config/runtimeSettings'
import { useAppLifecycleStore } from '@/app/lifecycle'

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    headers: { get: (): string => 'application/json' },
    json: async (): Promise<unknown> => body,
  } as unknown as Response
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  fetchMock = vi.fn(async () => jsonResponse(401, { message: 'Unauthenticated.' }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('application lifecycle', () => {
  it('starts unconfigured on a first run and blocks the wizard until a backend is saved', async () => {
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    expect(lifecycle.booted).toBe(true)
    expect(lifecycle.isConfigured).toBe(false)
    expect(lifecycle.phase).toBe('unconfigured')
    expect(lifecycle.readyToContinue).toBe(false)
    expect(lifecycle.readiness.find((item) => item.key === 'settings')?.status).toBe('fail')
  })

  it('restores the saved backend on the next start', async () => {
    localStorage.setItem(
      BROWSER_SETTINGS_KEY,
      JSON.stringify({ apiBaseUrl: 'https://api.alalamia.invalid/api', locale: 'en', timeoutMs: 12000 }),
    )

    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    expect(lifecycle.isConfigured).toBe(true)
    expect(lifecycle.settings.backendHost).toBe('api.alalamia.invalid')
    expect(lifecycle.settings.timeoutMs).toBe(12000)
    expect(lifecycle.phase).toBe('ready_for_login')
  })

  it('verifies a candidate backend without saving it', async () => {
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    const probe = await lifecycle.testConnection('https://api.alalamia.invalid/api')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(probe.outcome).toBe('unauthorized')
    expect(probe.ok).toBe(true)
    expect(lifecycle.isConfigured).toBe(false)
  })

  it('reports an unreachable backend instead of pretending it works', async () => {
    fetchMock.mockRejectedValueOnce(new Error('getaddrinfo ENOTFOUND'))
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    const probe = await lifecycle.testConnection('https://missing.alalamia.invalid/api')

    expect(probe.ok).toBe(false)
    expect(probe.outcome).toBe('unreachable')
    expect(lifecycle.readyToContinue).toBe(false)
  })

  it('persists a verified backend and switches the runtime client to it', async () => {
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    const result = await lifecycle.saveConnection('https://api.alalamia.invalid/api/')

    expect(result.ok).toBe(true)
    expect(lifecycle.isConfigured).toBe(true)
    expect(lifecycle.phase).toBe('ready_for_login')
    expect(lifecycle.settings.apiBaseUrl).toBe('https://api.alalamia.invalid/api')
    expect(lifecycle.settings.onboardingCompleted).toBe(true)

    const stored = localStorage.getItem(BROWSER_SETTINGS_KEY)
    expect(stored).not.toBeNull()
    expect(stored).toContain('api.alalamia.invalid')
    expect(stored).not.toContain('password')
  })

  it('refuses to save a backend that does not answer the platform contract', async () => {
    fetchMock.mockResolvedValue(jsonResponse(404, { message: 'Not Found' }))
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    const result = await lifecycle.saveConnection('https://shop.example.com/api')

    expect(result.ok).toBe(false)
    expect(lifecycle.isConfigured).toBe(false)
    expect(localStorage.getItem(BROWSER_SETTINGS_KEY)).toBeNull()
  })

  it('keeps the locale when the connection is cleared', async () => {
    localStorage.setItem(
      BROWSER_SETTINGS_KEY,
      JSON.stringify({ apiBaseUrl: 'https://api.alalamia.invalid/api', locale: 'en' }),
    )
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    await lifecycle.clearConnection()

    expect(lifecycle.isConfigured).toBe(false)
    expect(lifecycle.phase).toBe('unconfigured')
    expect(lifecycle.settings.locale).toBe('en')
  })

  it('keeps running with defaults when the settings document cannot be read', async () => {
    const broken = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('disk unavailable')
    })

    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    // An unreadable settings file must degrade to "run the wizard again", never to a crash.
    expect(broken).toHaveBeenCalled()
    expect(lifecycle.booted).toBe(true)
    expect(lifecycle.phase).toBe('unconfigured')
    expect(lifecycle.isConfigured).toBe(false)
    expect(lifecycle.fatalError).toBeNull()
    broken.mockRestore()
  })

  it('derives the phase from the session instead of the other way round', async () => {
    localStorage.setItem(BROWSER_SETTINGS_KEY, JSON.stringify({ apiBaseUrl: 'https://api.alalamia.invalid/api' }))
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    lifecycle.setPhaseFromSession(false, false)
    expect(lifecycle.phase).toBe('ready_for_login')

    lifecycle.setPhaseFromSession(true, true)
    expect(lifecycle.phase).toBe('selecting_store')

    lifecycle.setPhaseFromSession(true, false)
    expect(lifecycle.phase).toBe('authenticated')

    lifecycle.setPhaseFromSession(false, false, true)
    expect(lifecycle.phase).toBe('session_expired')
  })

  it('never reports an authenticated phase for an unconfigured install', async () => {
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    lifecycle.setPhaseFromSession(true, false)

    expect(lifecycle.phase).toBe('unconfigured')
  })

  it('switches to the offline phase and back', async () => {
    localStorage.setItem(BROWSER_SETTINGS_KEY, JSON.stringify({ apiBaseUrl: 'https://api.alalamia.invalid/api' }))
    const lifecycle = useAppLifecycleStore()
    await lifecycle.boot()

    lifecycle.markOffline(true)
    expect(lifecycle.phase).toBe('offline')
    expect(lifecycle.readiness.find((item) => item.key === 'network')?.status).toBe('fail')

    lifecycle.markOffline(false)
    expect(lifecycle.phase).toBe('ready_for_login')
  })
})
