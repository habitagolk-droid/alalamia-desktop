import { ApiError } from '@/api/errors'

export type ResourceFailureKind =
  | 'contract'
  | 'not-configured'
  | 'expired'
  | 'forbidden'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'parse'
  | 'http'
  | 'unknown'

export interface ResourceFailure {
  kind: ResourceFailureKind
  status: number | null
  /** Whether a second attempt could plausibly succeed. Contract and auth failures never can. */
  retryable: boolean
  message: string
}

export type ResourceStatus = 'loading' | 'ready' | 'empty' | 'blocked' | 'auth' | 'error'

export interface ResourceState<T> {
  status: ResourceStatus
  data: T | null
  failure: ResourceFailure | null
}

export function classifyResourceFailure(error: unknown): ResourceFailure {
  if (error instanceof ApiError) {
    const status = error.status ?? null
    switch (error.kind) {
      case 'contract':
      case 'not-configured':
        return { kind: error.kind, status, retryable: false, message: error.message }
      case 'http':
        if (error.status === 401) return { kind: 'expired', status, retryable: false, message: error.message }
        if (error.status === 403) return { kind: 'forbidden', status, retryable: false, message: error.message }
        return { kind: 'http', status, retryable: false, message: error.message }
      case 'network':
      case 'timeout':
        return { kind: error.kind, status, retryable: true, message: error.message }
      default:
        return { kind: error.kind, status, retryable: false, message: error.message }
    }
  }

  return {
    kind: 'unknown',
    status: null,
    retryable: false,
    message: error instanceof Error ? error.message : 'Unknown resource failure.',
  }
}

export function statusForFailure(failure: ResourceFailure): ResourceStatus {
  if (failure.kind === 'contract' || failure.kind === 'not-configured') return 'blocked'
  if (failure.kind === 'expired' || failure.kind === 'forbidden') return 'auth'
  return 'error'
}

/** Only collections can be empty; a single object response is always "ready". */
export function isEmptyResource(data: unknown): boolean {
  return Array.isArray(data) && data.length === 0
}
