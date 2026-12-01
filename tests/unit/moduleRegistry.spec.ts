import { describe, expect, it } from 'vitest'
import { ar } from '@/locales/ar'
import {
  MODULES,
  buildNavigation,
  isModuleVisible,
  moduleAvailability,
  moduleByKey,
  moduleByRouteName,
  visibleModules,
} from '@/modules/registry'

const FULL_ACCESS = { can: (_permission: string): boolean => true }
const NO_ACCESS = { can: (_permission: string): boolean => false }
const GRANTS = {
  can: (permission: string): boolean =>
    [
      'conversations.read',
      'customers.read',
      'orders.read',
      'products.read',
      'members.read',
      'notifications.read',
      'reports.read',
    ].includes(permission),
}

describe('module registry', () => {
  it('has unique keys, route names and paths', () => {
    expect(new Set(MODULES.map((module) => module.key)).size).toBe(MODULES.length)
    expect(new Set(MODULES.map((module) => module.routeName)).size).toBe(MODULES.length)
    expect(new Set(MODULES.map((module) => module.path)).size).toBe(MODULES.length)
  })

  it('covers the twelve modules the product claims', () => {
    expect(MODULES.map((module) => module.key)).toEqual([
      'dashboard',
      'conversations',
      'customers',
      'orders',
      'products',
      'stores',
      'team',
      'marketing',
      'reports',
      'devices',
      'audit',
      'settings',
    ])
  })

  it('gates the platform modules behind their platform permissions', () => {
    expect(moduleByKey('devices').permission).toBe('platform.devices.read')
    expect(moduleByKey('audit').permission).toBe('platform.audit.read')
    expect(isModuleVisible(moduleByKey('devices'), GRANTS)).toBe(false)
    expect(
      isModuleVisible(moduleByKey('devices'), { can: (permission) => permission === 'platform.devices.read' }),
    ).toBe(true)
  })

  it('keeps dashboard and settings reachable for every authenticated session', () => {
    expect(moduleByKey('dashboard').permission).toBeNull()
    expect(moduleByKey('settings').permission).toBeNull()
    expect(isModuleVisible(moduleByKey('dashboard'), NO_ACCESS)).toBe(true)
    expect(isModuleVisible(moduleByKey('settings'), NO_ACCESS)).toBe(true)
    expect(isModuleVisible(moduleByKey('orders'), NO_ACCESS)).toBe(false)
  })

  it('derives the sidebar from permissions and drops empty groups', () => {
    const empty = buildNavigation(NO_ACCESS)
    expect(empty.map((group) => group.key)).toEqual(['operations', 'system'])
    expect(empty[0]?.items.map((module) => module.key)).toEqual(['dashboard', 'stores'])

    const full = buildNavigation(FULL_ACCESS)
    expect(full.map((group) => group.key)).toEqual(['operations', 'growth', 'platform', 'system'])
    expect(full.flatMap((group) => group.items).length).toBe(MODULES.length)
  })

  it('shows exactly the modules whose permission the session holds', () => {
    expect(visibleModules(GRANTS).map((module) => module.key)).toEqual([
      'dashboard',
      'conversations',
      'customers',
      'orders',
      'products',
      'stores',
      'team',
      'marketing',
      'reports',
      'settings',
    ])
    expect(visibleModules(NO_ACCESS).map((module) => module.key)).toEqual(['dashboard', 'stores', 'settings'])
  })

  it('maps backend support to the availability flag the shell shows', () => {
    expect(moduleAvailability(moduleByKey('orders'))).toBe('available')
    expect(moduleAvailability(moduleByKey('products'))).toBe('available')
    expect(moduleAvailability({ ...moduleByKey('products'), support: 'unsupported' })).toBe('placeholder')
  })

  it('resolves modules by route name and documents the backend routes they read', () => {
    expect(moduleByRouteName('orders')?.key).toBe('orders')
    expect(moduleByRouteName('unknown')).toBeNull()
    for (const module of MODULES) {
      expect(module.backendRoutes.length, module.key).toBeGreaterThan(0)
      for (const route of module.backendRoutes) {
        expect(/^(GET|POST|PATCH|PUT|DELETE) \/v1\//.test(route), route).toBe(true)
      }
    }
  })

  it('has a translation for every label and description it renders', () => {
    for (const module of MODULES) {
      expect(ar[module.labelKey], module.labelKey).toBeTruthy()
      expect(ar[module.descriptionKey], module.descriptionKey).toBeTruthy()
      if (module.supportNoteKey !== undefined) {
        expect(ar[module.supportNoteKey], module.supportNoteKey).toBeTruthy()
      }
    }
  })
})
