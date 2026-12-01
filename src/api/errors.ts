export type ApiErrorKind =
  | 'not-configured'
  | 'contract'
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'http'
  | 'parse'

/**
 * Why the backend refused a request. Derived from the HTTP status so callers can branch on a
 * stable value instead of repeating status comparisons, and so the UI can pick a message.
 */
export type ApiErrorReason =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'validation'
  | 'conflict'
  | 'throttled'
  | 'server'
  | 'unexpected'

export type FieldErrors = Readonly<Record<string, readonly string[]>>

export interface ApiErrorInit {
  kind: ApiErrorKind
  message: string
  status?: number
  details?: Record<string, unknown>
  fieldErrors?: FieldErrors
  originalCause?: unknown
}

export function reasonForStatus(status: number | undefined): ApiErrorReason | null {
  if (status === undefined) return null
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 409) return 'conflict'
  if (status === 422) return 'validation'
  if (status === 429) return 'throttled'
  if (status >= 500) return 'server'
  return 'unexpected'
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | undefined
  readonly details: Record<string, unknown> | undefined
  readonly fieldErrors: FieldErrors | undefined
  readonly originalCause: unknown

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.kind = init.kind
    this.status = init.status
    this.details = init.details
    this.fieldErrors = init.fieldErrors
    this.originalCause = init.originalCause
  }

  get isCancellation(): boolean {
    return this.kind === 'aborted'
  }

  get reason(): ApiErrorReason | null {
    return this.kind === 'http' ? reasonForStatus(this.status) : null
  }

  /** Backend `error.code` when the response carried one, e.g. `store_integration_unavailable`. */
  get errorCode(): string | null {
    const value = this.details?.errorCode
    return typeof value === 'string' && value.length > 0 ? value : null
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

export function toApiErrorKind(value: unknown): ApiErrorKind | 'unknown' {
  return isApiError(value) ? value.kind : 'unknown'
}
