import { AUTH_CONTRACTS, type AuthOperation } from './contracts/auth'
import { ApiError } from './errors'
import type { HttpMethod } from './types'

/**
 * Logical operations the desktop app needs from the Alalamia backend.
 *
 * IMPORTANT: the Alalamia backend API contracts are not documented in this repository.
 * No endpoint path or method is registered here on purpose. Do not add entries without a
 * verifiable source (project documentation, OpenAPI document, or backend owner confirmation).
 * A missing entry is a deliberate, visible failure rather than a guessed request.
 */
export type DataContractKey =
  | 'orders.list'
  | 'orders.detail'
  | 'products.list'
  | 'products.detail'
  | 'customers.list'
  | 'customers.detail'
  | 'conversations.list'
  | 'conversations.messages'

export type ContractKey = DataContractKey | AuthOperation

export interface EndpointContract {
  method: HttpMethod
  /** Path template. `{param}` segments are filled from `pathParams`. */
  path: string
}

export type ContractRegistry = Readonly<Partial<Record<ContractKey, EndpointContract>>>

export const VERIFIED_CONTRACTS: ContractRegistry = Object.freeze({ ...AUTH_CONTRACTS })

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
