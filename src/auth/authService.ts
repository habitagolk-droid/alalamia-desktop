import type { ApiClient } from '@/api/client'
import { resolveContract, VERIFIED_CONTRACTS, type ContractRegistry } from '@/api/contracts'
import type { AuthOperation } from '@/api/contracts/auth'
import type { ApiRequest } from '@/api/types'

export interface AuthCallOptions {
  signal?: AbortSignal
  timeoutMs?: number
}

/**
 * Authentication boundary.
 *
 * Payloads and responses stay `unknown` because the backend contract is undocumented:
 * nothing is normalised, renamed or guessed here. Credentials given to `signIn` are
 * forwarded to the transport only; this class never stores, caches or logs them.
 *
 * With `AUTH_CONTRACTS` empty every method rejects with `kind: "contract"` before any
 * network access.
 */
export class AuthService {
  constructor(
    private readonly client: ApiClient,
    private readonly contracts: ContractRegistry = VERIFIED_CONTRACTS,
  ) {}

  signIn(payload: unknown, options: AuthCallOptions = {}): Promise<unknown> {
    return this.dispatch('auth.login', options, payload)
  }

  refresh(payload: unknown, options: AuthCallOptions = {}): Promise<unknown> {
    return this.dispatch('auth.refresh', options, payload)
  }

  loadSession(options: AuthCallOptions = {}): Promise<unknown> {
    return this.dispatch('auth.me', options)
  }

  signOut(options: AuthCallOptions = {}): Promise<unknown> {
    return this.dispatch('auth.logout', options)
  }

  private async dispatch(
    operation: AuthOperation,
    options: AuthCallOptions,
    payload?: unknown,
  ): Promise<unknown> {
    const contract = resolveContract(operation, this.contracts)
    const request: ApiRequest = { method: contract.method, path: contract.path }
    if (payload !== undefined) request.body = payload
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
