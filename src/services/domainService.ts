import type { ApiClient } from '@/api/client'
import { applyPathParams, resolveContract, VERIFIED_CONTRACTS, type ContractKey, type ContractRegistry } from '@/api/contracts'

export interface CallOptions {
  query?: Readonly<Record<string, string | number | boolean | undefined>>
  pathParams?: Readonly<Record<string, string | number>>
  body?: unknown
  signal?: AbortSignal
  timeoutMs?: number
}

/**
 * Base for domain services. A call is only possible when the matching operation
 * exists in the contract registry; otherwise it fails before touching the network.
 */
export abstract class DomainService {
  protected constructor(
    protected readonly client: ApiClient,
    protected readonly contracts: ContractRegistry = VERIFIED_CONTRACTS,
  ) {}

  protected async call<T>(key: ContractKey, options: CallOptions = {}): Promise<T> {
    const contract = resolveContract(key, this.contracts)
    const request: Parameters<ApiClient['request']>[0] = {
      method: contract.method,
      path: applyPathParams(contract.path, options.pathParams),
    }
    if (options.query) request.query = options.query
    if (options.body !== undefined) request.body = options.body
    if (options.signal) request.signal = options.signal
    if (options.timeoutMs !== undefined) request.timeoutMs = options.timeoutMs
    return await this.client.request<T>(request)
  }
}
