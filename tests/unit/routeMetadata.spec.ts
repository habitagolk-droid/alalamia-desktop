import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '@/router'
import { AUTH_CONTRACTS } from '@/api/contracts/auth'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import { VERIFIED_CONTRACTS } from '@/api/contracts'

describe('route metadata invariants', () => {
  const router = createAppRouter(createMemoryHistory())
  const appRoutes = router.getRoutes().filter((route) => route.name !== undefined)

  it('declares no permission names before the backend catalog exists', () => {
    const withPermission = appRoutes.filter((route) => typeof route.meta.permission === 'string')
    expect(withPermission).toHaveLength(0)
  })

  it('keeps every route protected while authentication is disabled', () => {
    expect(AUTH_RUNTIME_ENABLED).toBe(false)
    const publicRoutes = appRoutes.filter((route) => route.meta.public === true)
    expect(publicRoutes).toHaveLength(0)
  })

  it('registers no contracts while the backend contract is undocumented', () => {
    expect(Object.keys(VERIFIED_CONTRACTS)).toHaveLength(0)
    expect(Object.keys(AUTH_CONTRACTS)).toHaveLength(0)
  })
})
