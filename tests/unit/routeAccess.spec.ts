import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h } from 'vue'
import { PermissionPolicy } from '@/auth/permissions'
import { createAuthGuard, evaluateRouteAccess } from '@/auth/routeAccess'
import { establishSession, expireSession, resetSession, type SessionSnapshot } from '@/auth/sessionState'
import type { RouteMeta } from 'vue-router'

const NOW = 1_700_000_000_000

function session(permissions: string[] = []): SessionSnapshot {
  return establishSession({ subject: 'employee-1', permissions, expiresAt: null }, NOW)
}

describe('evaluateRouteAccess', () => {
  it('allows public routes without any session', () => {
    for (const snapshot of [resetSession(), resetSession('unconfigured'), expireSession(resetSession())]) {
      expect(
        evaluateRouteAccess({
          status: snapshot.status,
          policy: PermissionPolicy.empty(),
          isPublic: true,
          requiredPermission: 'orders.read',
        }),
      ).toBe('allow')
    }
  })

  it('requires a session for protected routes in every non-authenticated state', () => {
    const states = ['unconfigured', 'anonymous', 'authorizing', 'expired'] as const
    for (const status of states) {
      expect(
        evaluateRouteAccess({
          status,
          policy: PermissionPolicy.from(['orders.read']),
          isPublic: false,
          requiredPermission: null,
        }),
      ).toBe('login-required')
    }

    const refreshing = establishSession({ subject: 'a', permissions: [], expiresAt: null }, NOW)
    expect(
      evaluateRouteAccess({
        status: 'refreshing',
        policy: PermissionPolicy.from(refreshing.permissions),
        isPublic: false,
        requiredPermission: null,
      }),
    ).toBe('login-required')
  })

  it('allows an authenticated session without a route permission requirement', () => {
    expect(
      evaluateRouteAccess({
        status: 'authenticated',
        policy: PermissionPolicy.empty(),
        isPublic: false,
        requiredPermission: null,
      }),
    ).toBe('allow')
  })

  it('denies a protected route when the permission is not granted', () => {
    expect(
      evaluateRouteAccess({
        status: 'authenticated',
        policy: PermissionPolicy.from(['reports.read']),
        isPublic: false,
        requiredPermission: 'orders.read',
      }),
    ).toBe('permission-denied')

    expect(
      evaluateRouteAccess({
        status: 'authenticated',
        policy: PermissionPolicy.from(['orders.read']),
        isPublic: false,
        requiredPermission: 'orders.read',
      }),
    ).toBe('allow')
  })
})

describe('auth guard', () => {
  const Blank = defineComponent({ render: () => h('div') })
  const meta = (extra: Partial<RouteMeta> = {}): RouteMeta => ({
    titleKey: 'page.dashboard.title',
    moduleKey: 'dashboard',
    availability: 'available',
    ...extra,
  })

  function buildRouter(state: { snapshot: SessionSnapshot; policy: PermissionPolicy }, forbidden?: boolean) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: Blank, meta: meta({ public: true }) },
        { path: '/orders', name: 'orders', component: Blank, meta: meta({ permission: 'orders.read' }) },
        { path: '/login', name: 'login', component: Blank, meta: meta({ public: true }) },
        ...(forbidden
          ? [{ path: '/forbidden', name: 'forbidden', component: Blank, meta: meta({ public: true }) }]
          : []),
      ],
    })

    router.beforeEach(
      createAuthGuard({
        getSession: () => state.snapshot,
        getPolicy: () => state.policy,
        loginRouteName: 'login',
        ...(forbidden ? { forbiddenRouteName: 'forbidden' } : {}),
      }),
    )
    return router
  }

  it('redirects an unauthenticated user to the real login route', async () => {
    const state = { snapshot: resetSession(), policy: PermissionPolicy.empty() }
    const router = buildRouter(state)

    await router.push('/')
    await router.push('/orders')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/orders')
  })

  it('lets a session with the required permission reach the route', async () => {
    const state = { snapshot: session(['orders.read']), policy: PermissionPolicy.from(['orders.read']) }
    const router = buildRouter(state)

    await router.push('/orders')
    expect(router.currentRoute.value.name).toBe('orders')
  })

  it('blocks navigation when the permission is missing', async () => {
    const state = { snapshot: session(['reports.read']), policy: PermissionPolicy.from(['reports.read']) }
    const router = buildRouter(state)

    await router.push('/')
    await router.push('/orders')

    expect(router.currentRoute.value.name).toBe('home')
  })

  it('redirects to the forbidden route when one is configured', async () => {
    const state = { snapshot: session(['reports.read']), policy: PermissionPolicy.from(['reports.read']) }
    const router = buildRouter(state, true)

    await router.push('/orders')
    expect(router.currentRoute.value.name).toBe('forbidden')
  })
})
