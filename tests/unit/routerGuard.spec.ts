import { describe, expect, it } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'
import { decideNavigation, type ShellContext } from '@/router/guard'

const EMPTY_META = { titleKey: 'nav.dashboard', moduleKey: 'dashboard', availability: 'available' } as const

function route(name: string, overrides: Partial<RouteLocationNormalized> = {}): RouteLocationNormalized {
  return {
    name,
    path: `/${name}`,
    fullPath: `/${name}`,
    query: {},
    hash: '',
    params: {},
    matched: [],
    meta: { ...EMPTY_META },
    redirectedFrom: undefined,
    ...overrides,
  } as RouteLocationNormalized
}

const ANONYMOUS: ShellContext = { configured: true, authenticated: false, needsStoreSelection: false }
const AUTHENTICATED: ShellContext = { configured: true, authenticated: true, needsStoreSelection: false }
const NO_PERMISSION = (): boolean => false
const ALL_PERMISSIONS = (): boolean => true

describe('start-up navigation decisions', () => {
  it('sends an unconfigured install to the wizard and remembers where it wanted to go', () => {
    const context: ShellContext = { ...ANONYMOUS, configured: false }
    expect(decideNavigation(route('dashboard'), context, ALL_PERMISSIONS)).toEqual({
      name: 'setup',
      query: { redirect: '/dashboard' },
    })
    expect(decideNavigation(route('setup'), context, ALL_PERMISSIONS)).toBe(true)
  })

  it('keeps the login form reachable for an anonymous session', () => {
    expect(decideNavigation(route('login'), ANONYMOUS, NO_PERMISSION)).toBe(true)
    const forbidden = route('forbidden', { meta: { ...EMPTY_META, public: true } })
    expect(decideNavigation(forbidden, ANONYMOUS, NO_PERMISSION)).toBe(true)
  })

  it('never renders a module page for an anonymous session', () => {
    expect(decideNavigation(route('orders'), ANONYMOUS, ALL_PERMISSIONS)).toEqual({
      name: 'login',
      query: { redirect: '/orders' },
    })
  })

  it('asks for a store when the session holds several and none is chosen', () => {
    const context: ShellContext = { ...AUTHENTICATED, needsStoreSelection: true }
    expect(decideNavigation(route('dashboard'), context, ALL_PERMISSIONS)).toEqual({ name: 'select-store' })
    expect(decideNavigation(route('select-store'), context, ALL_PERMISSIONS)).toBe(true)
  })

  it('moves an authenticated session off the login and setup screens', () => {
    expect(decideNavigation(route('login'), AUTHENTICATED, ALL_PERMISSIONS)).toEqual({ name: 'dashboard' })
    expect(decideNavigation(route('setup'), AUTHENTICATED, ALL_PERMISSIONS)).toEqual({ name: 'dashboard' })
  })

  it('lets an anonymous session repair the connection from the setup screen', () => {
    expect(decideNavigation(route('setup'), ANONYMOUS, NO_PERMISSION)).toBe(true)
  })

  it('blocks a module the session cannot read and lets the permitted ones through', () => {
    const orders = route('orders', { meta: { ...EMPTY_META, permission: 'orders.read' } })
    expect(decideNavigation(orders, AUTHENTICATED, NO_PERMISSION)).toEqual({
      name: 'forbidden',
      query: { from: '/orders' },
    })
    expect(decideNavigation(orders, AUTHENTICATED, ALL_PERMISSIONS)).toBe(true)
  })

  it('treats a module without a permission requirement as open to any session', () => {
    expect(decideNavigation(route('dashboard'), AUTHENTICATED, NO_PERMISSION)).toBe(true)
  })
})
