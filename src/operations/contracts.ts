import { VERIFIED_CONTRACTS, type ContractKey, type ContractRegistry } from '@/api/contracts'
import type { OperationsMessageKey } from './i18n'
import type { OperationsModuleKey } from './types'

/**
 * Logical operations each operations module needs from the Alalamia backend.
 *
 * These are requirement identifiers, never endpoint paths. Nothing here may become a
 * request until a documented contract is registered in `src/api/contracts.ts`.
 */
export interface ContractRequirement {
  readonly operation: string
  readonly labelKey: OperationsMessageKey
  readonly required: boolean
}

export const OPERATIONS_MODULES: readonly OperationsModuleKey[] = [
  'conversations',
  'marketing',
  'reports',
  'settings',
  'devices',
  'security',
]

export const MODULE_REQUIREMENTS: Readonly<
  Record<OperationsModuleKey, readonly ContractRequirement[]>
> = {
  conversations: [
    { operation: 'conversations.list', labelKey: 'op.conversations.list', required: true },
    { operation: 'conversations.messages', labelKey: 'op.conversations.messages', required: true },
    { operation: 'conversations.assign', labelKey: 'op.conversations.assign', required: true },
    { operation: 'conversations.setStatus', labelKey: 'op.conversations.setStatus', required: true },
    { operation: 'conversations.setMode', labelKey: 'op.conversations.setMode', required: true },
  ],
  marketing: [
    { operation: 'notifications.list', labelKey: 'op.notifications.list', required: true },
    { operation: 'campaigns.list', labelKey: 'op.campaigns.list', required: true },
    { operation: 'campaigns.create', labelKey: 'op.campaigns.create', required: true },
    { operation: 'campaigns.schedule', labelKey: 'op.campaigns.schedule', required: true },
    { operation: 'audiences.segment', labelKey: 'op.audiences.segment', required: true },
    {
      operation: 'integrations.messagingStatus',
      labelKey: 'op.integrations.messagingStatus',
      required: true,
    },
  ],
  reports: [
    { operation: 'reports.orders', labelKey: 'op.reports.orders', required: true },
    { operation: 'reports.customers', labelKey: 'op.reports.customers', required: true },
    { operation: 'reports.products', labelKey: 'op.reports.products', required: true },
    { operation: 'reports.conversations', labelKey: 'op.reports.conversations', required: true },
    { operation: 'reports.campaigns', labelKey: 'op.reports.campaigns', required: true },
    { operation: 'reports.export', labelKey: 'op.reports.export', required: false },
  ],
  settings: [
    { operation: 'settings.get', labelKey: 'op.settings.get', required: true },
    { operation: 'settings.update', labelKey: 'op.settings.update', required: true },
    { operation: 'employees.list', labelKey: 'op.employees.list', required: true },
    { operation: 'roles.list', labelKey: 'op.roles.list', required: true },
  ],
  devices: [
    { operation: 'devices.list', labelKey: 'op.devices.list', required: true },
    { operation: 'devices.detail', labelKey: 'op.devices.detail', required: true },
    { operation: 'devices.transition', labelKey: 'op.devices.transition', required: true },
    // Registration belongs to tenant onboarding and has no desktop screen yet.
    { operation: 'devices.register', labelKey: 'op.devices.register', required: true },
  ],
  security: [
    { operation: 'integrations.status', labelKey: 'op.integrations.status', required: true },
    { operation: 'audit.list', labelKey: 'op.audit.events', required: true },
  ],
}

export interface RequirementReadiness extends ContractRequirement {
  readonly registered: boolean
}

export interface ModuleReadiness {
  readonly module: OperationsModuleKey
  readonly requirements: readonly RequirementReadiness[]
  readonly missingRequired: readonly string[]
  /** Contract completeness only. It never implies that the feature is implemented. */
  readonly contractsReady: boolean
}

export interface RequiredCount {
  readonly registered: number
  readonly total: number
}

export interface ReadinessSummary extends RequiredCount {
  readonly percent: number
  readonly contractsReady: boolean
}

export function countRequired(entry: ModuleReadiness): RequiredCount {
  const required = entry.requirements.filter((requirement) => requirement.required)
  return {
    registered: required.filter((requirement) => requirement.registered).length,
    total: required.length,
  }
}

export function summariseReadiness(
  entries: readonly ModuleReadiness[],
): ReadinessSummary {
  const totals = entries.reduce<RequiredCount>(
    (sum, entry) => {
      const count = countRequired(entry)
      return { registered: sum.registered + count.registered, total: sum.total + count.total }
    },
    { registered: 0, total: 0 },
  )

  return {
    ...totals,
    percent: totals.total === 0 ? 0 : Math.round((totals.registered / totals.total) * 100),
    contractsReady: entries.every((entry) => entry.contractsReady),
  }
}

export function isOperationRegistered(
  operation: string,
  registry: ContractRegistry = VERIFIED_CONTRACTS,
): boolean {
  if (!Object.prototype.hasOwnProperty.call(registry, operation)) return false
  return registry[operation as ContractKey] !== undefined
}

export function getModuleReadiness(
  module: OperationsModuleKey,
  registry: ContractRegistry = VERIFIED_CONTRACTS,
): ModuleReadiness {
  const requirements = MODULE_REQUIREMENTS[module].map((requirement) => ({
    ...requirement,
    registered: isOperationRegistered(requirement.operation, registry),
  }))
  const missingRequired = requirements
    .filter((requirement) => requirement.required && !requirement.registered)
    .map((requirement) => requirement.operation)

  return {
    module,
    requirements,
    missingRequired,
    contractsReady: missingRequired.length === 0,
  }
}

export function getAllReadiness(
  modules: readonly OperationsModuleKey[] = OPERATIONS_MODULES,
  registry: ContractRegistry = VERIFIED_CONTRACTS,
): readonly ModuleReadiness[] {
  return modules.map((module) => getModuleReadiness(module, registry))
}

const LOGICAL_OPERATION = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/

/**
 * Guards the catalog against accidentally containing a request path, a URL or a
 * duplicate operation identifier. Returns the problems found instead of throwing so
 * it can be asserted in tests.
 */
export function validateRequirementCatalog(): readonly string[] {
  const issues: string[] = []
  const seen = new Set<string>()

  for (const module of OPERATIONS_MODULES) {
    const requirements = MODULE_REQUIREMENTS[module]
    if (requirements.length === 0) issues.push(`Module "${module}" has no requirements.`)
    if (!requirements.some((requirement) => requirement.required)) {
      issues.push(`Module "${module}" has no required operation.`)
    }

    for (const requirement of requirements) {
      if (!LOGICAL_OPERATION.test(requirement.operation)) {
        issues.push(`Operation "${requirement.operation}" is not a logical identifier.`)
      }
      if (seen.has(requirement.operation)) {
        issues.push(`Duplicate operation "${requirement.operation}".`)
      }
      seen.add(requirement.operation)
    }
  }

  return issues
}
