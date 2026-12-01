import { apiClient } from '@/api'
import { ApiError } from '@/api/errors'
import { createAuthService, type AuthService, type SessionGrants } from './authService'
import { createSessionVault, type SessionVault } from './sessionVault'
import { clearAccessToken, setAccessToken } from './tokenHolder'

export interface EstablishedSession {
  grants: SessionGrants
  /** Epoch milliseconds of the access-token expiry, or null when unparsable. */
  accessExpiresAt: number | null
  /** Whether the refresh token reached the OS credential store. */
  persisted: boolean
}

export interface SessionGateway {
  signIn(email: string, password: string): Promise<EstablishedSession>
  restore(): Promise<EstablishedSession | null>
  signOut(): Promise<void>
  clearStoredRefreshToken(): Promise<void>
}

function expiryFrom(value: string): number | null {
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'http' && error.status === 401
}

/**
 * Owns the credential lifecycle: login, boot-time restore, rotation and logout.
 *
 * The access token only lives in memory (`tokenHolder`); the refresh token is handed to the
 * vault, which writes it to the OS credential store. When the vault is unavailable the
 * session still works but is not persisted, and the caller is told so instead of the app
 * pretending a restart will keep it.
 */
export class SessionService implements SessionGateway {
  private restoreInFlight: Promise<EstablishedSession | null> | null = null

  constructor(
    private readonly auth: AuthService,
    private readonly vault: SessionVault,
  ) {}

  async signIn(email: string, password: string): Promise<EstablishedSession> {
    const login = await this.auth.signIn({ email, password })
    setAccessToken(login.accessToken)
    const persisted = await this.persist(login.refreshToken)
    const grants = await this.auth.loadSession()
    return { grants, accessExpiresAt: expiryFrom(login.accessExpiresAt), persisted }
  }

  /**
   * Restores the session, collapsing concurrent calls into one.
   *
   * The refresh token rotates on every use, so two parallel restores would make the second
   * request present an already spent token (and the backend would revoke the family). Callers
   * therefore share a single in-flight attempt.
   */
  restore(): Promise<EstablishedSession | null> {
    if (this.restoreInFlight === null) {
      this.restoreInFlight = this.performRestore().finally(() => {
        this.restoreInFlight = null
      })
    }
    return this.restoreInFlight
  }

  private async performRestore(): Promise<EstablishedSession | null> {
    const refreshToken = await this.readStored()
    if (refreshToken === null) return null

    try {
      const refreshed = await this.auth.refresh(refreshToken)
      setAccessToken(refreshed.accessToken)
      await this.persist(refreshed.refreshToken)
      const grants = await this.auth.loadSession()
      return { grants, accessExpiresAt: expiryFrom(refreshed.accessExpiresAt), persisted: true }
    } catch (error) {
      if (isUnauthorized(error)) {
        await this.clearStoredRefreshToken()
        return null
      }
      throw error
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.auth.signOut()
    } catch {
      // A session the server already rejected still has to be dropped locally.
    } finally {
      clearAccessToken()
      await this.clearStoredRefreshToken()
    }
  }

  async clearStoredRefreshToken(): Promise<void> {
    try {
      await this.vault.clear()
    } catch {
      // The vault being unavailable means nothing was stored in the first place.
    }
  }

  private async readStored(): Promise<string | null> {
    try {
      return await this.vault.load()
    } catch {
      return null
    }
  }

  private async persist(refreshToken: string): Promise<boolean> {
    try {
      await this.vault.save(refreshToken)
      return true
    } catch {
      return false
    }
  }
}

let override: SessionGateway | null = null
let cached: SessionGateway | null = null

/** The application gateway. Tests replace it through `setSessionGateway`. */
export function getSessionGateway(): SessionGateway {
  if (override !== null) return override
  if (cached === null) {
    cached = new SessionService(createAuthService(apiClient), createSessionVault())
  }
  return cached
}

export function setSessionGateway(gateway: SessionGateway | null): void {
  override = gateway
}
