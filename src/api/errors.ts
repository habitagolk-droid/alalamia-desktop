export type ApiErrorKind =
  | 'not-configured'
  | 'contract'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'http'
  | 'parse'

export interface ApiErrorInit {
  kind: ApiErrorKind
  message: string
  status?: number
  details?: Record<string, unknown>
  originalCause?: unknown
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | undefined
  readonly details: Record<string, unknown> | undefined
  readonly originalCause: unknown

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.kind = init.kind
    this.status = init.status
    this.details = init.details
    this.originalCause = init.originalCause
  }

  get isCancellation(): boolean {
    return this.kind === 'aborted'
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

export function toApiErrorKind(value: unknown): ApiErrorKind | 'unknown' {
  return isApiError(value) ? value.kind : 'unknown'
}
