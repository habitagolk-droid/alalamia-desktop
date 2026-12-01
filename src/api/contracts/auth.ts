import type { ContractRegistry } from '../contracts'

/**
 * Authentication operations on the business channel.
 *
 * Source of truth: `habitagolk-droid/platform-core` @ build/full-system
 * (`routes/api.php`, `PlatformAuthController`), verified against a live local instance on
 * 2026-12-01. See `docs/API_CONTRACT.md` and `docs/INTEGRATION_TEST_REPORT.md`.
 *
 * `auth.refresh` stays out of this registry on purpose: the refresh token lives in the OS
 * credential store (via Rust) and is sent by the session service, not by page code.
 */
export type AuthOperation = 'auth.login' | 'auth.me' | 'auth.logout'

export const AUTH_OPERATIONS: readonly AuthOperation[] = Object.freeze([
  'auth.login',
  'auth.me',
  'auth.logout',
])

/** Declares the desktop client so the backend returns the refresh token in the body. */
export const DESKTOP_CLIENT_HEADER = 'X-Client-Mode'
export const DESKTOP_CLIENT_VALUE = 'desktop'

export const AUTH_CONTRACTS: ContractRegistry = Object.freeze({
  'auth.login': {
    method: 'POST',
    path: '/v1/auth/login',
    source: 'platform-core routes/api.php: POST v1/auth/login',
  },
  'auth.me': {
    method: 'GET',
    path: '/v1/auth/me',
    source: 'platform-core routes/api.php: GET v1/auth/me',
  },
  'auth.logout': {
    method: 'POST',
    path: '/v1/auth/logout',
    source: 'platform-core routes/api.php: POST v1/auth/logout',
  },
})
