import { describe, expect, it } from 'vitest'
import { PermissionDeniedError, PermissionPolicy } from '@/auth/permissions'

describe('permission policy', () => {
  it('denies everything by default', () => {
    const policy = PermissionPolicy.empty()

    expect(policy.size).toBe(0)
    expect(policy.can('orders.read')).toBe(false)
    expect(policy.can('')).toBe(false)
    expect(() => policy.assert('orders.read')).toThrow(PermissionDeniedError)
  })

  it('grants only the exact strings provided by the backend', () => {
    const policy = PermissionPolicy.from(['orders.read', ' reports.read '])

    expect(policy.can('orders.read')).toBe(true)
    expect(policy.can('reports.read')).toBe(true)
    expect(policy.can('orders.write')).toBe(false)
    expect(policy.can('*')).toBe(false)
    expect(policy.can('orders')).toBe(false)
    expect(policy.snapshot()).toEqual(['orders.read', 'reports.read'])
  })

  it('ignores blank entries instead of widening access', () => {
    const policy = PermissionPolicy.from(['', '   ', 'customers.read'])
    expect(policy.size).toBe(1)
    expect(policy.snapshot()).toEqual(['customers.read'])
  })

  it('keeps policies isolated from each other', () => {
    const first = PermissionPolicy.from(['orders.read'])
    const second = PermissionPolicy.from(['reports.read'])

    expect(first.can('reports.read')).toBe(false)
    expect(second.can('orders.read')).toBe(false)
    expect(PermissionPolicy.empty().can('orders.read')).toBe(false)
  })
})
