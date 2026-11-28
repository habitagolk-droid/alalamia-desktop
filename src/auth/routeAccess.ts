import type { NavigationGuard, RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import type { PermissionPolicy } from './permissions'
import type { AuthStatus, SessionSnapshot } from './sessionState'

declare module 'vue-router' {
  interface RouteMeta {
    /** Route reachable without a session. Nothing is public by default. */
    public?: boolean
    /** Permission string a route needs, exactly as provided by the backend session. */
    permission?: string
  }
}

export type RouteAccessDecision = 'allow' | 'login-required' | 'permission-denied'

export interface RouteAccessInput {
  status: AuthStatus
  policy: PermissionPolicy
  isPublic: boolean
  requiredPermission: string | null
}

/**
 * Strict by default: a route is allowed only for an authenticated session, and only when
 * the session holds the exact permission the route declares. Missing metadata requires a
 * session; there is no implicit grant.
 */
export function evaluateRouteAccess(input: RouteAccessInput): RouteAccessDecision {
  if (input.isPublic) return 'allow'
  if (input.status !== 'authenticated') return 'login-required'
  if (input.requiredPermission !== null && !input.policy.can(input.requiredPermission)) {
    return 'permission-denied'
  }
  return 'allow'
}

export function toRouteAccessInput(
  to: Pick<RouteLocationNormalized, 'meta'>,
  session: SessionSnapshot,
  policy: PermissionPolicy,
): RouteAccessInput {
  const permission = to.meta.permission
  return {
    status: session.status,
    policy,
    isPublic: to.meta.public === true,
    requiredPermission: typeof permission === 'string' && permission.trim().length > 0 ? permission : null,
  }
}

export interface AuthGuardOptions {
  getSession: () => SessionSnapshot
  getPolicy: () => PermissionPolicy
  /** Must be an existing route name; the guard never invents a login screen. */
  loginRouteName: string
  forbiddenRouteName?: string
}

/**
 * Navigation guard factory. It is only mounted when `AUTH_RUNTIME_ENABLED` is true, which
 * requires a documented contract and a real login route.
 */
export function createAuthGuard(options: AuthGuardOptions): NavigationGuard {
  return (to) => {
    const decision = evaluateRouteAccess(
      toRouteAccessInput(to, options.getSession(), options.getPolicy()),
    )

    if (decision === 'allow') return true

    const target: RouteLocationRaw | false =
      decision === 'permission-denied'
        ? options.forbiddenRouteName
          ? { name: options.forbiddenRouteName }
          : false
        : { name: options.loginRouteName, query: { redirect: to.fullPath } }

    return target
  }
}
