import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

export const ROUTE = {
  setup: 'setup',
  login: 'login',
  selectStore: 'select-store',
  forbidden: 'forbidden',
} as const

export interface ShellContext {
  /** A backend URL has been saved and verified at least once. */
  configured: boolean
  authenticated: boolean
  /** Session holds several stores and has not picked one. */
  needsStoreSelection: boolean
}

export type NavigationDecision = true | RouteLocationRaw

function isPublic(target: RouteLocationNormalized): boolean {
  return target.meta.public === true
}

function permissionOf(target: RouteLocationNormalized): string | null {
  const permission = target.meta.permission
  return typeof permission === 'string' && permission.trim().length > 0 ? permission : null
}

/**
 * One decision point for the whole start-up journey:
 *
 * unconfigured → `/setup`; configured but anonymous → `/login` (with `/setup` kept reachable to
 * repair the connection); authenticated without a store
 * → `/select-store`; authenticated without the route's permission → `/forbidden`.
 *
 * The rule that matters most: a build with no saved backend can never render the ERP shell, and
 * a failed session restore can never hide the login form (it only lands on `/login`).
 */
export function decideNavigation(
  target: RouteLocationNormalized,
  context: ShellContext,
  can: (permission: string) => boolean,
): NavigationDecision {
  const name = typeof target.name === 'string' ? target.name : null

  if (!context.configured) {
    if (name === ROUTE.setup) return true
    return { name: ROUTE.setup, query: { redirect: target.fullPath } }
  }

  if (name === ROUTE.setup) {
    // An anonymous operator must be able to re-point the backend: a wrong or dead saved URL is
    // exactly when the login form cannot help, so the wizard stays reachable without a session.
    return context.authenticated ? { name: 'dashboard' } : true
  }

  if (!context.authenticated) {
    if (name === ROUTE.login) return true
    if (isPublic(target) && name !== ROUTE.selectStore) return true
    return { name: ROUTE.login, query: { redirect: target.fullPath } }
  }

  if (context.needsStoreSelection && name !== ROUTE.selectStore) {
    return { name: ROUTE.selectStore }
  }

  if (name === ROUTE.login) {
    return context.needsStoreSelection ? { name: ROUTE.selectStore } : { name: 'dashboard' }
  }

  const required = permissionOf(target)
  if (required !== null && !can(required)) return { name: ROUTE.forbidden, query: { from: target.fullPath } }

  return true
}
