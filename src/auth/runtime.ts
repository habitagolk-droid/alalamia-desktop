/**
 * Authentication runtime switch.
 *
 * Stays `false` until the backend authentication contract is documented (OpenAPI 3 or
 * equivalent official documentation), a staging host exists, and the CSP allow-list for
 * that host is approved. While false:
 *  - the router guard is not mounted, so the shell behaves exactly as before,
 *  - no login UI is rendered, because there is nothing real to authenticate against.
 */
export const AUTH_RUNTIME_ENABLED = false

/** Route name that must exist before the guard can redirect an unauthenticated user. */
export const AUTH_LOGIN_ROUTE_NAME = 'login'
