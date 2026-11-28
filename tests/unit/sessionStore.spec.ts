import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSessionStore } from '@/stores/session'

const NOW = 1_700_000_000_000

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('session store', () => {
  it('starts unconfigured with no grants while authentication is not wired', () => {
    const store = useSessionStore()

    expect(store.status).toBe('unconfigured')
    expect(store.permissions).toEqual([])
    expect(store.isAuthenticated).toBe(false)
    expect(store.can('orders.read')).toBe(false)
  })

  it('grants exactly the permissions of the established session', () => {
    const store = useSessionStore()

    store.beginAuthorization()
    expect(store.status).toBe('authorizing')

    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)

    expect(store.status).toBe('authenticated')
    expect(store.subject).toBe('employee-1')
    expect(store.can('orders.read')).toBe(true)
    expect(store.can('orders.write')).toBe(false)
  })

  it('replaces grants completely when another session is established', () => {
    const store = useSessionStore()

    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)
    store.establish({ subject: 'employee-2', permissions: ['reports.read'], expiresAt: null }, NOW)

    expect(store.subject).toBe('employee-2')
    expect(store.can('orders.read')).toBe(false)
    expect(store.can('reports.read')).toBe(true)
    expect(store.permissions).toEqual(['reports.read'])
  })

  it('drops every grant on expiry, logout and reset', () => {
    const store = useSessionStore()
    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)

    store.expire()
    expect(store.status).toBe('expired')
    expect(store.can('orders.read')).toBe(false)

    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)
    store.reset()
    expect(store.status).toBe('unconfigured')
    expect(store.can('orders.read')).toBe(false)
  })

  it('auto-expires a stale session when freshness is checked', () => {
    const store = useSessionStore()
    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: NOW + 1_000 }, NOW)

    store.ensureFreshSession(NOW + 1_001)
    expect(store.status).toBe('expired')
    expect(store.permissions).toEqual([])
  })

  it('maps 401 to expiry, 403 to forbidden and ignores other statuses', () => {
    const store = useSessionStore()
    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)

    expect(store.handleApiFailure(500)).toBe('ignored')
    expect(store.status).toBe('authenticated')

    expect(store.handleApiFailure(403)).toBe('forbidden')
    expect(store.status).toBe('authenticated')
    expect(store.can('orders.read')).toBe(true)

    expect(store.handleApiFailure(401)).toBe('expired')
    expect(store.status).toBe('expired')
    expect(store.can('orders.read')).toBe(false)
  })

  it('refreshes only an authenticated session', () => {
    const store = useSessionStore()

    expect(store.beginRefresh(NOW)).toBe(false)

    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: NOW + 1_000 }, NOW)
    expect(store.beginRefresh(NOW)).toBe(true)
    expect(store.status).toBe('refreshing')

    store.completeRefresh(
      { subject: 'employee-1', permissions: ['orders.read', 'reports.read'], expiresAt: NOW + 60_000 },
      NOW,
    )
    expect(store.status).toBe('authenticated')
    expect(store.can('reports.read')).toBe(true)
  })

  it('never persists the session to web storage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const store = useSessionStore()

    store.establish({ subject: 'employee-1', permissions: ['orders.read'], expiresAt: null }, NOW)
    store.expire()
    store.reset()

    expect(setItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
  })
})
