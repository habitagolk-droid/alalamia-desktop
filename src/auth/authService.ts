import type { ApiClient } from '@/api/client'
import { resolveContract, VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import { DESKTOP_CLIENT_HEADER, DESKTOP_CLIENT_VALUE, type AuthOperation } from '@/api/contracts/auth'
import { ApiError } from '@/api/errors'
import type { ApiRequest } from '@/api/types'

export interface AuthCallOptions {
  signal?: AbortSignal
  timeoutMs?: number
}

export interface SessionUser {
  id: string
  name: string
  email: string | null
  username: string | null
}

export interface SessionRole {
  role: string
  name: string
  scope_type: string
  scope_key: string
}

export interface SessionStoreRef {
  id: string
  tenant_id: string
  name: string
  slug: string
}

export interface SessionTenantRef {
  id: string
  name: string
  slug: string
}

export interface SessionGrants {
  user: SessionUser
  channel: string
  permissions: readonly string[]
  roles: readonly SessionRole[]
  tenants: readonly SessionTenantRef[]
  stores: readonly SessionStoreRef[]
}

export interface LoginResult {
  accessToken: string
  accessExpiresAt: string
  refreshToken: string
  refreshExpiresAt: string | null
  grants: SessionGrants
}

/** The refresh endpoint is a separate, documented exchange; it is not a page-level contract. */
export const REFRESH_PATH = '/v1/auth/refresh'

function contractError(operation: string, detail: string): ApiError {
  return new ApiError({
    kind: 'parse',
    message: `Unexpected ${operation} response: ${detail}`,
    details: { operation },
  })
}

function requireString(value: unknown, operation: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw contractError(operation, `"${field}" must be a non-empty string`)
  }
  return value
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function stringList(value: unknown, operation: string, field: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
    throw contractError(operation, `"${field}" must be an array of strings`)
  }
  return value as string[]
}

function asObject(value: unknown, operation: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw contractError(operation, 'body must be a JSON object')
  }
  return value as Record<string, unknown>
}

function parseUser(value: unknown, operation: string): SessionUser {
  const user = asObject(value, operation)
  return {
    id: requireString(user.id, operation, 'user.id'),
    name: requireString(user.name, operation, 'user.name'),
    email: optionalString(user.email),
    username: optionalString(user.username),
  }
}

function parseRoles(value: unknown, operation: string): SessionRole[] {
  if (!Array.isArray(value)) throw contractError(operation, '"roles" must be an array')
  return value.map((entry) => {
    const role = asObject(entry, operation)
    return {
      role: requireString(role.role, operation, 'roles[].role'),
      name: requireString(role.name, operation, 'roles[].name'),
      scope_type: requireString(role.scope_type, operation, 'roles[].scope_type'),
      scope_key: requireString(role.scope_key, operation, 'roles[].scope_key'),
    }
  })
}

function parseMemberships(value: unknown, operation: string): { tenants: SessionTenantRef[]; stores: SessionStoreRef[] } {
  const memberships = value === undefined ? {} : asObject(value, operation)
  const tenantsRaw = memberships.tenants ?? []
  const storesRaw = memberships.stores ?? []
  if (!Array.isArray(tenantsRaw) || !Array.isArray(storesRaw)) {
    throw contractError(operation, '"memberships" must contain tenant and store arrays')
  }
  return {
    tenants: tenantsRaw.map((entry) => {
      const tenant = asObject(entry, operation)
      return {
        id: requireString(tenant.id, operation, 'tenants[].id'),
        name: requireString(tenant.name, operation, 'tenants[].name'),
        slug: requireString(tenant.slug, operation, 'tenants[].slug'),
      }
    }),
    stores: storesRaw.map((entry) => {
      const store = asObject(entry, operation)
      return {
        id: requireString(store.id, operation, 'stores[].id'),
        tenant_id: requireString(store.tenant_id, operation, 'stores[].tenant_id'),
        name: requireString(store.name, operation, 'stores[].name'),
        slug: requireString(store.slug, operation, 'stores[].slug'),
      }
    }),
  }
}

export function parseSessionGrants(body: unknown, operation = 'auth.me'): SessionGrants {
  const root = asObject(body, operation)
  const data = asObject(root.data ?? root, operation)
  const memberships = parseMemberships(data.memberships, operation)
  return {
    user: parseUser(data, operation),
    channel: requireString(data.channel, operation, 'channel'),
    permissions: stringList(data.permissions ?? [], operation, 'permissions'),
    roles: parseRoles(data.roles ?? [], operation),
    tenants: memberships.tenants,
    stores: memberships.stores,
  }
}

export function parseLoginResult(body: unknown): LoginResult {
  const operation = 'auth.login'
  const root = asObject(body, operation)
  return {
    accessToken: requireString(root.access_token, operation, 'access_token'),
    accessExpiresAt: requireString(root.expires_at, operation, 'expires_at'),
    refreshToken: requireString(root.refresh_token, operation, 'refresh_token'),
    refreshExpiresAt: optionalString(root.refresh_expires_at),
    grants: {
      user: parseUser(root.user, operation),
      channel: optionalString(root.channel) ?? 'business',
      permissions: [],
      roles: [],
      tenants: [],
      stores: [],
    },
  }
}

/**
 * Authentication boundary. It validates the backend payload before anything reaches the
 * session store, so a drifted response fails as a parse error instead of a half-filled
 * session. Credentials and tokens are never logged or persisted here.
 */
export class AuthService {
  constructor(
    private readonly client: ApiClient,
    private readonly contracts: ContractRegistry = VERIFIED_CONTRACTS,
  ) {}

  async signIn(credentials: { email: string; password: string }, options: AuthCallOptions = {}): Promise<LoginResult> {
    const body = await this.dispatch('auth.login', { ...options, body: credentials })
    return parseLoginResult(body)
  }

  async loadSession(options: AuthCallOptions = {}): Promise<SessionGrants> {
    const body = await this.dispatch('auth.me', options)
    return parseSessionGrants(body)
  }

  async signOut(options: AuthCallOptions = {}): Promise<void> {
    await this.dispatch('auth.logout', options)
  }

  /**
   * Exchanges a refresh token for a new pair. Rotated tokens replace the stored one; a
   * rejected token surfaces as an ApiError with status 401 and the caller must drop the
   * session.
   */
  async refresh(refreshToken: string, options: AuthCallOptions = {}): Promise<LoginResult> {
    const request: ApiRequest = {
      method: 'POST',
      path: REFRESH_PATH,
      body: { refresh_token: refreshToken },
      headers: { [DESKTOP_CLIENT_HEADER]: DESKTOP_CLIENT_VALUE },
    }
    if (options.signal) request.signal = options.signal
    if (options.timeoutMs !== undefined) request.timeoutMs = options.timeoutMs
    const body = await this.client.request<unknown>(request)
    return parseLoginResult(body)
  }

  private async dispatch(operation: AuthOperation, options: AuthCallOptions & { body?: unknown }): Promise<unknown> {
    const contract = resolveContract(operation, this.contracts)
    const request: ApiRequest = {
      method: contract.method,
      path: contract.path,
      headers: { [DESKTOP_CLIENT_HEADER]: DESKTOP_CLIENT_VALUE },
    }
    if (options.body !== undefined) request.body = options.body
    if (options.signal) request.signal = options.signal
    if (options.timeoutMs !== undefined) request.timeoutMs = options.timeoutMs
    return await this.client.request<unknown>(request)
  }
}

export function createAuthService(
  client: ApiClient,
  contracts: ContractRegistry = VERIFIED_CONTRACTS,
): AuthService {
  return new AuthService(client, contracts)
}
