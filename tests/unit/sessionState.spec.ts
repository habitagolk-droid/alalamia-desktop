import { describe, expect, it } from 'vitest'
import {
  AuthStateError,
  ensureFresh,
  establishSession,
  expireSession,
  hasExpired,
  resetSession,
  startAuthorization,
  startRefresh,
  completeRefresh,
} from '@/auth/sessionState'

const NOW = 1_700_000_000_000

describe('session state machine', () => {
  it('starts anonymous or unconfigured with no grants', () => {
    expect(resetSession()).toEqual({ status: 'anonymous', subject: null, permissions: [], expiresAt: null })
    expect(resetSession('unconfigured').status).toBe('unconfigured')
    expect(startAuthorization().status).toBe('authorizing')
  })

  it('establishes a session with the backend-provided permissions only', () => {
    const session = establishSession(
      { subject: 'employee-1', permissions: ['orders.read', 'reports.read'], expiresAt: NOW + 60_000 },
      NOW,
    )

    expect(session.status).toBe('authenticated')
    expect(session.subject).toBe('employee-1')
    expect(session.permissions).toEqual(['orders.read', 'reports.read'])
    expect(hasExpired(session, NOW)).toBe(false)
  })

  it('deduplicates and sorts permissions but never invents any', () => {
    const session = establishSession(
      { subject: 'employee-1', permissions: ['b', 'a', 'b'], expiresAt: null },
      NOW,
    )
    expect(session.permissions).toEqual(['a', 'b'])
  })

  it('rejects malformed sessions instead of guessing', () => {
    expect(() => establishSession({ subject: '  ', permissions: [], expiresAt: null }, NOW)).toThrow(AuthStateError)
    expect(() =>
      establishSession({ subject: 'x', permissions: ['ok'], expiresAt: Number.NaN }, NOW),
    ).toThrow(AuthStateError)
    expect(() =>
      establishSession({ subject: 'x', permissions: ['  '], expiresAt: null }, NOW),
    ).toThrow(AuthStateError)
  })

  it('treats an already expired session as expired without grants', () => {
    const session = establishSession(
      { subject: 'employee-1', permissions: ['orders.read'], expiresAt: NOW - 1 },
      NOW,
    )
    expect(session.status).toBe('expired')
    expect(session.permissions).toEqual([])
  })

  it('expires a session once the deadline passes and drops grants', () => {
    const session = establishSession(
      { subject: 'employee-1', permissions: ['orders.read'], expiresAt: NOW + 1_000 },
      NOW,
    )

    expect(ensureFresh(session, NOW + 999).status).toBe('authenticated')
    const expired = ensureFresh(session, NOW + 1_000)
    expect(expired.status).toBe('expired')
    expect(expired.permissions).toEqual([])
    expect(expireSession(session).permissions).toEqual([])
  })

  it('refreshes only from an authenticated session and keeps grants until completion', () => {
    const authenticated = establishSession(
      { subject: 'employee-1', permissions: ['orders.read'], expiresAt: NOW + 1_000 },
      NOW,
    )

    const refreshing = startRefresh(authenticated)
    expect(refreshing.status).toBe('refreshing')

    const refreshed = completeRefresh(
      refreshing,
      { subject: 'employee-1', permissions: ['orders.read', 'reports.read'], expiresAt: NOW + 120_000 },
      NOW,
    )
    expect(refreshed.status).toBe('authenticated')
    expect(refreshed.permissions).toEqual(['orders.read', 'reports.read'])

    expect(startRefresh(resetSession())).toEqual(resetSession())
    expect(() => completeRefresh(authenticated, { subject: 'x', permissions: [], expiresAt: null }, NOW)).toThrow(
      AuthStateError,
    )
  })

  it('ends the refresh as expired when the backend returns an expired session', () => {
    const authenticated = establishSession({ subject: 'a', permissions: ['x'], expiresAt: null }, NOW)
    const refreshing = startRefresh(authenticated)
    const result = completeRefresh(refreshing, { subject: 'a', permissions: ['x'], expiresAt: NOW - 5 }, NOW)

    expect(result.status).toBe('expired')
    expect(result.permissions).toEqual([])
  })
})
