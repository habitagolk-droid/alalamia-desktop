import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '@/router'
import { AUTH_CONTRACTS } from '@/api/contracts/auth'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import { VERIFIED_CONTRACTS } from '@/api/contracts'

describe('route metadata invariants', () => {
  const router = createAppRouter(createMemoryHistory())
  const appRoutes = router.getRoutes().filter((route) => route.name !== undefined)

  it('declares only permissions the backend catalogue actually contains', () => {
    const documented = new Set([
      'ai.use',
      'automations.manage',
      'automations.read',
      'campaigns.manage',
      'campaigns.read',
      'conversations.assign',
      'conversations.manage',
      'conversations.read',
      'conversations.reply',
      'customers.manage',
      'customers.read',
      'integrations.manage',
      'integrations.read',
      'members.read',
      'notifications.manage',
      'notifications.read',
      'orders.manage',
      'orders.read',
      'products.read',
      'reports.read',
      'segments.manage',
      'segments.read',
      'platform.tenants.read',
      'platform.tenants.manage',
      'platform.stores.read',
      'platform.stores.manage',
      'platform.users.read',
      'platform.devices.read',
      'platform.devices.manage',
      'platform.audit.read',
      'platform.settings.manage',
      'platform.ai.read',
      'platform.ai.manage',
      'platform.reports.read',
      'platform.ops.read',
    ])
    const declared = appRoutes
      .map((route) => route.meta.permission)
      .filter((permission): permission is string => typeof permission === 'string')

    expect(declared.length).toBeGreaterThan(0)
    for (const permission of declared) {
      expect(documented.has(permission), permission).toBe(true)
    }
  })

  it('keeps the pre-session screens public and nothing else', () => {
    expect(AUTH_RUNTIME_ENABLED).toBe(true)
    const publicRoutes = appRoutes.filter((route) => route.meta.public === true)
    // the wizard, the login form, the store picker and the 403 page are the only screens that
    // exist outside an authenticated shell; every module route stays protected.
    expect(publicRoutes.map((route) => route.name).sort()).toEqual(['forbidden', 'login', 'select-store', 'setup'])
    const protectedRoutes = appRoutes.filter((route) => route.meta.public !== true && route.name !== undefined)
    expect(protectedRoutes.length).toBeGreaterThanOrEqual(10)
  })

  it('registers the documented auth contracts and nothing wildcarded', () => {
    expect(Object.keys(AUTH_CONTRACTS).sort()).toEqual(['auth.login', 'auth.logout', 'auth.me'])
    for (const [key, contract] of Object.entries(VERIFIED_CONTRACTS)) {
      expect(contract?.path.startsWith('/v1/'), key).toBe(true)
      expect(contract?.source, key).toBeTruthy()
    }
  })
})
