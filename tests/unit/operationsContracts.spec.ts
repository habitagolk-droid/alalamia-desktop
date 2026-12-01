import { describe, expect, it } from 'vitest'
import {
  type ContractKey,
  type ContractRegistry,
  type EndpointContract,
} from '@/api/contracts'
import {
  countRequired,
  getAllReadiness,
  getModuleReadiness,
  isOperationRegistered,
  MODULE_REQUIREMENTS,
  OPERATIONS_MODULES,
  summariseReadiness,
  validateRequirementCatalog,
} from '@/operations/contracts'

describe('operations requirement catalog', () => {
  it('passes its own integrity checks', () => {
    expect(validateRequirementCatalog()).toEqual([])
  })

  it('contains logical identifiers only, never paths or URLs', () => {
    const operations = OPERATIONS_MODULES.flatMap((module) =>
      MODULE_REQUIREMENTS[module].map((requirement) => requirement.operation),
    )
    expect(operations.length).toBeGreaterThan(0)
    for (const operation of operations) {
      expect(operation).not.toContain('/')
      expect(operation).not.toContain('://')
      expect(operation).not.toContain('?')
      expect(operation).not.toContain(' ')
    }
  })

  it('marks a requirement registered only when the registry holds that exact operation', () => {
    for (const module of OPERATIONS_MODULES) {
      const readiness = getModuleReadiness(module)
      for (const requirement of readiness.requirements) {
        expect(requirement.registered).toBe(isOperationRegistered(requirement.operation))
      }
      expect(readiness.missingRequired).toEqual(
        readiness.requirements
          .filter((requirement) => requirement.required && !requirement.registered)
          .map((requirement) => requirement.operation),
      )
    }
  })
})

describe('operations readiness evaluation', () => {
  const partial: ContractRegistry = {
    'conversations.list': { method: 'GET', path: '/contracts-under-test/list' },
    'conversations.messages': { method: 'GET', path: '/contracts-under-test/{conversationId}' },
  }

  it('marks only explicitly registered operations as available', () => {
    const readiness = getModuleReadiness('conversations', partial)
    const registeredByOperation = new Map(
      readiness.requirements.map((requirement) => [requirement.operation, requirement.registered]),
    )

    expect(registeredByOperation.get('conversations.list')).toBe(true)
    expect(registeredByOperation.get('conversations.messages')).toBe(true)
    expect(registeredByOperation.get('conversations.assign')).toBe(false)
    expect(readiness.missingRequired).toEqual([
      'conversations.assign',
      'conversations.setStatus',
      'conversations.setMode',
    ])
    expect(readiness.contractsReady).toBe(false)
  })

  it('becomes ready only when every required operation is registered', () => {
    const complete: Partial<Record<ContractKey, EndpointContract>> = {}
    for (const module of OPERATIONS_MODULES) {
      for (const requirement of MODULE_REQUIREMENTS[module]) {
        if (!requirement.required) continue
        complete[requirement.operation as ContractKey] = {
          method: 'GET',
          path: `/contracts-under-test/${requirement.operation}`,
        }
      }
    }

    const readiness = getModuleReadiness('reports', complete)
    expect(readiness.contractsReady).toBe(true)
    expect(readiness.missingRequired).toEqual([])
    // `reports.export` is optional and remains unregistered without blocking readiness.
    const optional = readiness.requirements.find((requirement) => requirement.operation === 'reports.export')
    expect(optional?.required).toBe(false)
    expect(optional?.registered).toBe(false)
  })

  it('does not count inherited properties or unknown identifiers', () => {
    expect(isOperationRegistered('conversations.list')).toBe(true)
    expect(isOperationRegistered('toString', partial)).toBe(false)
    expect(isOperationRegistered('conversations.unknown', partial)).toBe(false)
  })

  it('evaluates only the requested modules', () => {
    const result = getAllReadiness(['devices'], partial)
    expect(result.map((entry) => entry.module)).toEqual(['devices'])
  })
})

describe('operations readiness summary', () => {
  it('counts required operations only and keeps optional ones out of totals', () => {
    const reports = getModuleReadiness('reports')
    const counts = countRequired(reports)

    expect(counts.total).toBe(5)
    expect(counts.registered).toBe(0)
    expect(reports.requirements.some((requirement) => !requirement.required)).toBe(true)
  })

  it('reports zero percent when nothing is required instead of dividing by zero', () => {
    const empty = {
      module: 'reports' as const,
      requirements: [],
      missingRequired: [],
      contractsReady: true,
    }

    expect(summariseReadiness([empty])).toEqual({
      registered: 0,
      total: 0,
      percent: 0,
      contractsReady: true,
    })
  })

  it('uses contractsReady only when every requested module is complete', () => {
    const blocked = summariseReadiness(getAllReadiness(['reports', 'devices']))
    expect(blocked.contractsReady).toBe(false)
    expect(blocked.registered).toBeLessThan(blocked.total)
    expect(blocked.percent).toBeGreaterThan(0)
    expect(blocked.percent).toBeLessThan(100)

    const complete: Partial<Record<ContractKey, EndpointContract>> = {}
    for (const requirement of MODULE_REQUIREMENTS.reports) {
      if (!requirement.required) continue
      complete[requirement.operation as ContractKey] = {
        method: 'GET',
        path: `/contracts-under-test/${requirement.operation}`,
      }
    }

    const ready = summariseReadiness(getAllReadiness(['reports'], complete))
    expect(ready).toMatchObject({
      registered: 5,
      total: 5,
      percent: 100,
      contractsReady: true,
    })
  })
})
