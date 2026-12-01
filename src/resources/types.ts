import { ApiError } from '@/api/errors'

export type ResourceFailureKind =
  | 'contract'
  | 'not-configured'
  | 'expired'
  | 'forbidden'
  | 'not-linked'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'parse'
  | 'http'
  | 'unknown'

/** The backend answered, but the store has no product connector yet. */
export const STORE_INTEGRATION_UNAVAILABLE = 'store_integration_unavailable'

export interface ResourceFailure {
  kind: ResourceFailureKind
  status: number | null
  /** Whether a second attempt could plausibly succeed. Contract and auth failures never can. */
  retryable: boolean
  message: string
  /** Backend `error.code`, so the UI can name a documented state instead of guessing. */
  code: string | null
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
    const code = error.errorCode
    const failure = (kind: ResourceFailureKind, retryable: boolean): ResourceFailure => ({
      kind,
      status,
      retryable,
      message: error.message,
      code,
    })

    switch (error.kind) {
      case 'contract':
      case 'not-configured':
        return failure(error.kind, false)
      case 'http':
        if (error.status === 401) return failure('expired', false)
        if (error.status === 403) return failure('forbidden', false)
        // A 404 the backend documented as "connector not linked" is a known state, not a fault.
        if (error.status === 404 && error.errorCode === STORE_INTEGRATION_UNAVAILABLE) {
          return failure('not-linked', false)
        }
        return failure('http', false)
      case 'network':
      case 'timeout':
        return failure(error.kind, true)
      default:
        return failure(error.kind, false)
    }
  }

  return {
    kind: 'unknown',
    status: null,
    retryable: false,
    message: error instanceof Error ? error.message : 'Unknown resource failure.',
    code: null,
  }
}

export function statusForFailure(failure: ResourceFailure): ResourceStatus {
  if (
    failure.kind === 'contract' ||
    failure.kind === 'not-configured' ||
    failure.kind === 'not-linked'
  ) {
    return 'blocked'
  }
  if (failure.kind === 'expired' || failure.kind === 'forbidden') return 'auth'
  return 'error'
}

/** Only collections can be empty; a single object response is always "ready". */
export function isEmptyResource(data: unknown): boolean {
  return Array.isArray(data) && data.length === 0
}
