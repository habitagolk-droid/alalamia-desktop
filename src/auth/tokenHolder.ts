/**
 * Process-memory holder for the access token. Nothing here touches storage: the token is
 * lost on reload by design, and a reload re-establishes it from the refresh token in the
 * OS credential store.
 */
let accessToken: string | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token !== null && token.trim().length > 0 ? token : null
}

export function getAccessToken(): string | null {
  return accessToken
}

export function clearAccessToken(): void {
  accessToken = null
}
