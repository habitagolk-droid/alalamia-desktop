import { describe, expect, it } from 'vitest'
import {
  VERIFIED_CONTRACTS,
  type ContractKey,
  type ContractRegistry,
  type EndpointContract,
} from '@/api/contracts'
import {
  getAllReadiness,
  getModuleReadiness,
  isOperationRegistered,
  MODULE_REQUIREMENTS,
  OPERATIONS_MODULES,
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

  it('treats every required operation as missing while the registry is empty', () => {
    expect(Object.keys(VERIFIED_CONTRACTS)).toHaveLength(0)

    for (const module of OPERATIONS_MODULES) {
      const readiness = getModuleReadiness(module)
      expect(readiness.ready).toBe(false)
      expect(readiness.missingRequired.length).toBeGreaterThan(0)
      expect(readiness.requirements.every((requirement) => !requirement.registered)).toBe(true)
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
    expect(readiness.ready).toBe(false)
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
    expect(readiness.ready).toBe(true)
    expect(readiness.missingRequired).toEqual([])
    // `reports.export` is optional and remains unregistered without blocking readiness.
    const optional = readiness.requirements.find((requirement) => requirement.operation === 'reports.export')
    expect(optional?.required).toBe(false)
    expect(optional?.registered).toBe(false)
  })

  it('does not count inherited properties or unknown identifiers', () => {
    expect(isOperationRegistered('conversations.list')).toBe(false)
    expect(isOperationRegistered('toString', partial)).toBe(false)
    expect(isOperationRegistered('conversations.unknown', partial)).toBe(false)
  })

  it('evaluates only the requested modules', () => {
    const result = getAllReadiness(['devices'], partial)
    expect(result.map((entry) => entry.module)).toEqual(['devices'])
  })
})
