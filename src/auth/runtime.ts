/**
 * Authentication runtime switch.
 *
 * Enabled because the business-channel auth contract is documented and was exercised against
 * a live backend instance: login returns a refresh token in the body for the desktop client,
 * `/auth/me` returns computed permissions and store memberships, and logout revokes the
 * session (see `docs/API_CONTRACT.md`, `docs/INTEGRATION_TEST_REPORT.md`).
 *
 * The runtime is still configuration-gated: without `VITE_ALALAMIA_API_BASE_URL` the app
 * reports "unconfigured" and shows no login form, so a build can never authenticate against
 * a guessable default host.
 */
export const AUTH_RUNTIME_ENABLED = true

/** Route name that must exist before the guard can redirect an unauthenticated user. */
export const AUTH_LOGIN_ROUTE_NAME = 'login'
