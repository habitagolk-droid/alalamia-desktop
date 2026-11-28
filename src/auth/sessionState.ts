export type AuthStatus =
  | 'unconfigured'
  | 'anonymous'
  | 'authorizing'
  | 'authenticated'
  | 'refreshing'
  | 'expired'

export interface SessionDescriptor {
  subject: string
  permissions: readonly string[]
  /** Epoch milliseconds, or null when the backend did not document an expiry. */
  expiresAt: number | null
}

export interface SessionSnapshot {
  status: AuthStatus
  subject: string | null
  permissions: readonly string[]
  expiresAt: number | null
}

export class AuthStateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthStateError'
  }
}

export function anonymousSession(status: Extract<AuthStatus, 'anonymous' | 'unconfigured'>): SessionSnapshot {
  return { status, subject: null, permissions: [], expiresAt: null }
}

export function isAuthenticated(snapshot: SessionSnapshot): boolean {
  return snapshot.status === 'authenticated'
}

export function hasExpired(snapshot: SessionSnapshot, now: number): boolean {
  if (snapshot.status !== 'authenticated') return false
  return snapshot.expiresAt !== null && now >= snapshot.expiresAt
}

function normalizePermissions(permissions: readonly string[]): readonly string[] {
  const unique = new Set<string>()
  for (const permission of permissions) {
    if (typeof permission !== 'string' || permission.trim().length === 0) {
      throw new AuthStateError('Permission entries must be non-empty strings.')
    }
    unique.add(permission.trim())
  }
  return Object.freeze([...unique].sort())
}

function normalizeDescriptor(descriptor: SessionDescriptor): SessionDescriptor {
  const subject = typeof descriptor.subject === 'string' ? descriptor.subject.trim() : ''
  if (subject.length === 0) {
    throw new AuthStateError('Session subject must be a non-empty string.')
  }
  const expiresAt = descriptor.expiresAt
  if (expiresAt !== null && (!Number.isFinite(expiresAt) || expiresAt <= 0)) {
    throw new AuthStateError('Session expiry must be a positive epoch timestamp or null.')
  }
  return { subject, permissions: normalizePermissions(descriptor.permissions), expiresAt }
}

export function startAuthorization(): SessionSnapshot {
  return { status: 'authorizing', subject: null, permissions: [], expiresAt: null }
}

/**
 * Applies a backend-provided session. A session that is already past its expiry is
 * recorded as expired and grants nothing.
 */
export function establishSession(descriptor: SessionDescriptor, now: number): SessionSnapshot {
  const normalized = normalizeDescriptor(descriptor)
  if (normalized.expiresAt !== null && now >= normalized.expiresAt) {
    return { status: 'expired', subject: normalized.subject, permissions: [], expiresAt: normalized.expiresAt }
  }
  return {
    status: 'authenticated',
    subject: normalized.subject,
    permissions: normalized.permissions,
    expiresAt: normalized.expiresAt,
  }
}

/** Refresh keeps the current grants only while the renewal is in flight for an authenticated session. */
export function startRefresh(snapshot: SessionSnapshot): SessionSnapshot {
  if (snapshot.status !== 'authenticated') return snapshot
  return { ...snapshot, status: 'refreshing' }
}

export function completeRefresh(snapshot: SessionSnapshot, descriptor: SessionDescriptor, now: number): SessionSnapshot {
  if (snapshot.status !== 'refreshing') {
    throw new AuthStateError('A refresh can only complete from the refreshing state.')
  }
  const refreshed = establishSession(descriptor, now)
  if (refreshed.status === 'expired') return refreshed
  return { ...refreshed, status: 'authenticated' }
}

/** Expiry drops every grant; a stale token must never keep permissions alive. */
export function expireSession(snapshot: SessionSnapshot): SessionSnapshot {
  return { status: 'expired', subject: snapshot.subject, permissions: [], expiresAt: snapshot.expiresAt }
}

export function resetSession(status: Extract<AuthStatus, 'anonymous' | 'unconfigured'> = 'anonymous'): SessionSnapshot {
  return anonymousSession(status)
}

export function ensureFresh(snapshot: SessionSnapshot, now: number): SessionSnapshot {
  return hasExpired(snapshot, now) ? expireSession(snapshot) : snapshot
}
