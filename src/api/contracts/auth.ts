import type { ContractRegistry } from '../contracts'

/**
 * Logical authentication operations the desktop client will need.
 *
 * These are operation *names*, not a contract. No endpoint, HTTP method, request body,
 * response shape, token format, lifetime, refresh semantics or permission enumeration is
 * known or claimed here: the Alalamia backend publishes no authentication documentation
 * (no OpenAPI document, no staging host, no token policy).
 *
 * Therefore `AUTH_CONTRACTS` stays empty and every authentication call fails with
 * `kind: "contract"` before any network access. Registering an operation requires a
 * verifiable source: an OpenAPI 3 document (or equivalent official documentation) plus a
 * staging host, reviewed with the backend owner.
 */
export type AuthOperation = 'auth.login' | 'auth.refresh' | 'auth.me' | 'auth.logout'

export const AUTH_OPERATIONS: readonly AuthOperation[] = Object.freeze([
  'auth.login',
  'auth.refresh',
  'auth.me',
  'auth.logout',
])

export const AUTH_CONTRACTS: ContractRegistry = Object.freeze({})
