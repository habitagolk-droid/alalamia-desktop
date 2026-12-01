import type { Component } from 'vue'
import {
  createRouter,
  createWebHashHistory,
  type RouteLocationNormalized,
  type RouteMeta,
  type RouteRecordRaw,
  type Router,
  type RouterHistory,
} from 'vue-router'
import { AUTH_LOGIN_ROUTE_NAME } from '@/auth/runtime'
import { MODULES, moduleAvailability } from '@/modules/registry'
import { useSessionStore } from '@/stores/session'
import { useAppLifecycleStore } from '@/app/lifecycle'
import { decideNavigation, ROUTE } from './guard'
import type { MessageKey } from '@/locales'
import type { ModuleAvailability, ModuleKey } from '@/types/navigation'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey: MessageKey
    moduleKey: ModuleKey
    availability: ModuleAvailability
    /** Reachable without a session (setup, login, store picker, forbidden). */
    public?: boolean
    /** Exact permission from `/auth/me`. Absent means "any authenticated session". */
    permission?: string
  }
}

const publicRoute = (
  name: string,
  path: string,
  titleKey: MessageKey,
  component: () => Promise<Component>,
): RouteRecordRaw => ({
  name,
  path,
  component,
  meta: {
    titleKey,
    moduleKey: 'dashboard',
    availability: 'available',
    public: true,
  },
})

/** Module routes are generated from the registry, so a page cannot exist without navigation. */
const moduleRoutes: RouteRecordRaw[] = MODULES.map((module) => {
  const meta: RouteMeta = {
    titleKey: `page.${module.key}.title` as MessageKey,
    moduleKey: module.key,
    availability: moduleAvailability(module),
  }
  if (module.permission !== null) meta.permission = module.permission
  return {
    name: module.routeName,
    path: module.path,
    component: module.component,
    meta,
  }
})

export const routes: readonly RouteRecordRaw[] = [
  publicRoute(ROUTE.setup, '/setup', 'setup.title', () => import('@/modules/setup/SetupWizardPage.vue')),
  publicRoute(AUTH_LOGIN_ROUTE_NAME, '/login', 'auth.title', () => import('@/modules/auth/LoginPage.vue')),
  publicRoute(ROUTE.selectStore, '/select-store', 'store.select.title', () => import('@/modules/auth/SelectStorePage.vue')),
  publicRoute(ROUTE.forbidden, '/forbidden', 'forbidden.title', () => import('@/modules/auth/ForbiddenPage.vue')),
  ...moduleRoutes,
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export interface RouterOptions {
  /**
   * Tests mount individual pages with a seeded session; they turn the guard off explicitly.
   * Production always enforces it — the default is not configurable at build time.
   */
  enforceAuth?: boolean
}

export function createAppRouter(
  history: RouterHistory = createWebHashHistory(),
  options: RouterOptions = {},
): Router {
  const router = createRouter({
    history,
    routes: routes as RouteRecordRaw[],
    scrollBehavior: () => ({ top: 0 }),
  })

  const enforceAuth = options.enforceAuth ?? true
  if (!enforceAuth) return router

  router.beforeEach((to: RouteLocationNormalized) => {
    const lifecycle = useAppLifecycleStore()
    const session = useSessionStore()
    return decideNavigation(
      to,
      {
        configured: lifecycle.isConfigured,
        authenticated: session.isAuthenticated,
        needsStoreSelection: session.needsStoreSelection,
      },
      (permission) => session.can(permission),
    )
  })

  return router
}
