import type { ApiClient } from '@/api/client'
import type { ContractRegistry } from '@/api/contracts'
import { DomainService, type CallOptions } from './domainService'

export interface DeviceQuery {
  status?: string | undefined
  tenant_id?: string | undefined
  page?: number | undefined
  per_page?: number | undefined
}

export interface AuditQuery {
  outcome?: string | undefined
  action?: string | undefined
  scope_type?: string | undefined
  scope_key?: string | undefined
  from?: string | undefined
  to?: string | undefined
  page?: number | undefined
  per_page?: number | undefined
}

/**
 * Platform control plane: the device registry and the audit trail. These routes are
 * not store-scoped, so every call here needs a `platform.*` grant.
 */
export class PlatformService extends DomainService {
  constructor(client: ApiClient, contracts?: ContractRegistry) {
    super(client, contracts)
  }

  listDevices<T = unknown>(query: DeviceQuery = {}, options: CallOptions = {}): Promise<T> {
    return this.call<T>('devices.list', { ...options, query: compact(query) })
  }

  device<T = unknown>(deviceId: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>('devices.detail', { ...options, pathParams: { device: deviceId } })
  }

  transitionDevice<T = unknown>(
    deviceId: string,
    status: string,
    reason: string,
    options: CallOptions = {},
  ): Promise<T> {
    return this.call<T>('devices.transition', {
      ...options,
      pathParams: { device: deviceId },
      body: { status, reason },
    })
  }

  listAuditEvents<T = unknown>(query: AuditQuery = {}, options: CallOptions = {}): Promise<T> {
    return this.call<T>('audit.list', { ...options, query: compact(query) })
  }
}

/** Drops empty filters so the request carries only what the operator actually chose. */
function compact<T extends object>(query: T): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(query).filter(
      (entry): entry is [string, string | number] =>
        (typeof entry[1] === 'string' && entry[1].length > 0) || typeof entry[1] === 'number',
    ),
  )
}
