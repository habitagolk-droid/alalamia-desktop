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
    ])
    const declared = appRoutes
      .map((route) => route.meta.permission)
      .filter((permission): permission is string => typeof permission === 'string')

    expect(declared.length).toBeGreaterThan(0)
    for (const permission of declared) {
      expect(documented.has(permission), permission).toBe(true)
    }
  })

  it('exposes exactly one public route: the login screen', () => {
    expect(AUTH_RUNTIME_ENABLED).toBe(true)
    const publicRoutes = appRoutes.filter((route) => route.meta.public === true)
    expect(publicRoutes.map((route) => route.name)).toEqual(['login'])
  })

  it('registers the documented auth contracts and nothing wildcarded', () => {
    expect(Object.keys(AUTH_CONTRACTS).sort()).toEqual(['auth.login', 'auth.logout', 'auth.me'])
    for (const [key, contract] of Object.entries(VERIFIED_CONTRACTS)) {
      expect(contract?.path.startsWith('/v1/'), key).toBe(true)
      expect(contract?.source, key).toBeTruthy()
    }
  })
})
