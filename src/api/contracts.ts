import { AUTH_CONTRACTS, type AuthOperation } from './contracts/auth'
import { ApiError } from './errors'
import type { HttpMethod } from './types'

/**
 * Logical operations the desktop app consumes from the Alalamia backend.
 *
 * Every entry in `VERIFIED_CONTRACTS` must name its source: a route in
 * `habitagolk-droid/platform-core` plus the live response that was checked against it.
 * Adding an endpoint without that evidence is the one thing this registry exists to prevent.
 */
export type DataContractKey =
  | 'stores.list'
  | 'orders.list'
  | 'orders.detail'
  | 'products.list'
  | 'products.detail'
  | 'customers.list'
  | 'customers.detail'
  | 'conversations.list'
  | 'conversations.detail'
  | 'conversations.messages'
  | 'conversations.reply'
  | 'conversations.assign'
  | 'conversations.close'
  | 'conversations.priority'
  | 'members.list'
  | 'notifications.list'
  | 'notifications.detail'
  | 'conversations.reopen'
  | 'reports.summary'
  | 'integrations.status'
  | 'devices.list'
  | 'devices.detail'
  | 'devices.transition'
  | 'audit.list'

export type ContractKey = DataContractKey | AuthOperation

export interface EndpointContract {
  method: HttpMethod
  /** Path template. `{param}` segments are filled from `pathParams`. */
  path: string
  /** Where this shape was verified. Required for every registered data contract. */
  source?: string
}

export type ContractRegistry = Readonly<Partial<Record<ContractKey, EndpointContract>>>

const STORE = '/v1/business/stores/{store}'
const MANAGEMENT = '/v1/management'

const BUSINESS_CONTRACTS: ContractRegistry = Object.freeze({
  'stores.list': {
    method: 'GET',
    path: '/v1/business/stores',
    source: 'StoreDirectoryController: GET v1/business/stores',
  },
  'members.list': {
    method: 'GET',
    path: `${STORE}/members`,
    source: 'StoreMembersController: GET v1/business/stores/{store}/members',
  },
  'customers.list': {
    method: 'GET',
    path: `${STORE}/customers`,
    source: 'StoreCustomersController::index: GET .../customers',
  },
  'customers.detail': {
    method: 'GET',
    path: `${STORE}/customers/{customer}`,
    source: 'StoreCustomersController::show: GET .../customers/{customer}',
  },
  'orders.list': {
    method: 'GET',
    path: `${STORE}/orders`,
    source: 'StoreOrdersController::index: GET .../orders',
  },
  'orders.detail': {
    method: 'GET',
    path: `${STORE}/orders/{order}`,
    source: 'StoreOrdersController::show: GET .../orders/{order}',
  },
  'products.list': {
    method: 'GET',
    path: `${STORE}/products`,
    source: 'StoreProductsController: GET .../products (404 store_integration_unavailable until the store is linked)',
  },
  'notifications.list': {
    method: 'GET',
    path: `${STORE}/notifications`,
    source: 'StoreNotificationsController::index: GET .../notifications',
  },
  'conversations.list': {
    method: 'GET',
    path: `${STORE}/conversations`,
    source: 'StoreConversationsController::index: GET .../conversations',
  },
  'conversations.detail': {
    method: 'GET',
    path: `${STORE}/conversations/{conversation}`,
    source: 'StoreConversationsController::show: GET .../conversations/{conversation}',
  },
  'conversations.reply': {
    method: 'POST',
    path: `${STORE}/conversations/{conversation}/messages`,
    source: 'StoreConversationsController::message: POST .../messages',
  },
  'conversations.assign': {
    method: 'POST',
    path: `${STORE}/conversations/{conversation}/handoff`,
    source: 'StoreConversationsController::handoff: POST .../handoff',
  },
  'conversations.close': {
    method: 'POST',
    path: `${STORE}/conversations/{conversation}/close`,
    source: 'StoreConversationsController::close: POST .../close',
  },
  'conversations.priority': {
    method: 'POST',
    path: `${STORE}/conversations/{conversation}/priority`,
    source: 'StoreConversationsController::priority: POST .../priority',
  },
  'conversations.reopen': {
    method: 'POST',
    path: `${STORE}/conversations/{conversation}/reopen`,
    source: 'StoreConversationsController::reopen: POST .../reopen',
  },
  'notifications.detail': {
    method: 'GET',
    path: `${STORE}/notifications/{notification}`,
    source: 'StoreNotificationsController::show: GET .../notifications/{notification}',
  },
  'reports.summary': {
    method: 'GET',
    path: `${STORE}/reports/summary`,
    source: 'StoreReportsController::summary: GET .../reports/summary',
  },
  'integrations.status': {
    method: 'GET',
    path: `${STORE}/integrations/status`,
    source: 'StoreIntegrationController::status: GET .../integrations/status',
  },
})

/**
 * Platform control-plane routes. These are not store-scoped: they answer to the
 * `platform.*` grants a Master Admin holds and to nothing else.
 */
const MANAGEMENT_CONTRACTS: ContractRegistry = Object.freeze({
  'devices.list': {
    method: 'GET',
    path: `${MANAGEMENT}/devices`,
    source: 'ManagementDeviceController::index: GET v1/management/devices',
  },
  'devices.detail': {
    method: 'GET',
    path: `${MANAGEMENT}/devices/{device}`,
    source: 'ManagementDeviceController::show: GET v1/management/devices/{device}',
  },
  'devices.transition': {
    method: 'POST',
    path: `${MANAGEMENT}/devices/{device}/state`,
    source: 'ManagementDeviceController::transition: POST v1/management/devices/{device}/state',
  },
  'audit.list': {
    method: 'GET',
    path: `${MANAGEMENT}/audit-events`,
    source: 'ManagementAuditEventController::index: GET v1/management/audit-events',
  },
})

export const VERIFIED_CONTRACTS: ContractRegistry = Object.freeze({
  ...BUSINESS_CONTRACTS,
  ...MANAGEMENT_CONTRACTS,
  ...AUTH_CONTRACTS,
})

export function resolveContract(key: ContractKey, registry: ContractRegistry = VERIFIED_CONTRACTS): EndpointContract {
  const contract = registry[key]
  if (!contract) {
    throw new ApiError({
      kind: 'contract',
      message: `No verified API contract registered for "${key}".`,
      details: { operation: key },
    })
  }
  return contract
}

export function applyPathParams(path: string, params: Readonly<Record<string, string | number>> | undefined): string {
  if (!params) return path
  return path.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name]
    if (value === undefined || String(value).trim().length === 0) {
      throw new ApiError({
        kind: 'contract',
        message: `Missing path parameter "${name}".`,
        details: { parameter: name },
      })
    }
    return encodeURIComponent(String(value))
  })
}
