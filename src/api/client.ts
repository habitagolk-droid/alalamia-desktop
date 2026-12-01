import { createLogger, type Logger } from '@/lib/logger'
import { redactUrl } from '@/lib/redaction'
import { DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS, MIN_TIMEOUT_MS } from './config'
import { ApiError } from './errors'
import { createFetchTransport } from './transport'
import type { ApiRequest, ApiTransport } from './types'

export interface ApiClientSettings {
  baseUrl: string | null
  timeoutMs: number
}

export interface ApiClientOptions {
  baseUrl?: string | null
  timeoutMs?: number
  transport?: ApiTransport
  logger?: Logger
  defaultHeaders?: Readonly<Record<string, string>>
  /**
   * Supplies the bearer token for each request. The token is held in process memory by
   * the session store; it is never written to storage and never logged.
   */
  tokenProvider?: () => string | null
}

interface LogContext {
  method: string
  path: string
  timedOut: boolean
  abortedByCaller: boolean
}

/**
 * Central HTTP client: one place for URL building, timeouts, cancellation and
 * error normalisation. It never logs request bodies, headers, tokens or full URLs.
 */
export class ApiClient {
  private readonly baseUrl: string | null
  private readonly timeoutMs: number
  private readonly transport: ApiTransport
  private readonly logger: Logger
  private readonly defaultHeaders: Readonly<Record<string, string>>
  private readonly tokenProvider: (() => string | null) | null

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? null)
    this.timeoutMs = clampTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    this.transport = options.transport ?? createFetchTransport()
    this.logger = options.logger ?? createLogger()
    this.defaultHeaders = options.defaultHeaders ?? {}
    this.tokenProvider = options.tokenProvider ?? null
  }

  get isConfigured(): boolean {
    return this.baseUrl !== null
  }

  get settings(): ApiClientSettings {
    return { baseUrl: this.baseUrl, timeoutMs: this.timeoutMs }
  }

  async request<T>(request: ApiRequest): Promise<T> {
    if (this.baseUrl === null) {
      throw new ApiError({
        kind: 'not-configured',
        message: 'Alalamia API base URL is not configured.',
        details: { expectedEnv: 'VITE_ALALAMIA_API_BASE_URL' },
      })
    }

    const url = buildUrl(this.baseUrl, request)
    const logPath = redactUrl(url)
    const timeoutMs = clampTimeout(request.timeoutMs ?? this.timeoutMs)
    const startedAt = Date.now()

    const controller = new AbortController()
    const callerSignal = request.signal
    const forwardAbort = (): void => controller.abort()
    if (callerSignal) {
      if (callerSignal.aborted) controller.abort()
      else callerSignal.addEventListener('abort', forwardAbort, { once: true })
    }

    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)

    this.logger.debug('api.request', { method: request.method, path: logPath, timeoutMs })

    try {
      const response = await this.transport(
        toTransportRequest(request, url, controller.signal, this.requestHeaders()),
      )
      const durationMs = Date.now() - startedAt

      if (response.status < 200 || response.status >= 300) {
        this.logger.warn('api.http_error', {
          method: request.method,
          path: logPath,
          status: response.status,
          durationMs,
        })
        throw new ApiError({
          kind: 'http',
          status: response.status,
          message: `Request failed with HTTP ${response.status}.`,
          details: { method: request.method, path: logPath },
        })
      }

      this.logger.debug('api.response', {
        method: request.method,
        path: logPath,
        status: response.status,
        durationMs,
      })
      return response.data as T
    } catch (error) {
      throw this.normalizeError(error, {
        method: request.method,
        path: logPath,
        timedOut,
        abortedByCaller: callerSignal?.aborted === true,
      })
    } finally {
      clearTimeout(timer)
      callerSignal?.removeEventListener('abort', forwardAbort)
    }
  }

  private requestHeaders(): Readonly<Record<string, string>> {
    const headers: Record<string, string> = { ...this.defaultHeaders }
    const token = this.tokenProvider?.() ?? null
    if (token !== null && token.length > 0) headers.authorization = `Bearer ${token}`
    return headers
  }

  private normalizeError(error: unknown, context: LogContext): ApiError {
    if (error instanceof ApiError) return error

    if (context.timedOut) {
      this.logger.warn('api.timeout', { method: context.method, path: context.path })
      return new ApiError({
        kind: 'timeout',
        message: 'Request timed out.',
        details: { method: context.method, path: context.path },
        originalCause: error,
      })
    }

    if (context.abortedByCaller) {
      this.logger.debug('api.aborted', { method: context.method, path: context.path })
      return new ApiError({
        kind: 'aborted',
        message: 'Request was cancelled.',
        details: { method: context.method, path: context.path },
        originalCause: error,
      })
    }

    if (error instanceof SyntaxError) {
      this.logger.warn('api.parse_error', { method: context.method, path: context.path })
      return new ApiError({
        kind: 'parse',
        message: 'Response was not valid JSON.',
        details: { method: context.method, path: context.path },
        originalCause: error,
      })
    }

    this.logger.warn('api.network_error', { method: context.method, path: context.path })
    return new ApiError({
      kind: 'network',
      message: 'Network request failed.',
      details: { method: context.method, path: context.path },
      originalCause: error,
    })
  }
}

export function toTransportRequest(
  request: ApiRequest,
  url: string,
  signal: AbortSignal,
  defaultHeaders: Readonly<Record<string, string>> = {},
): ApiRequest {
  const headers: Record<string, string> = { ...defaultHeaders, ...request.headers }
  const merged: ApiRequest = { method: request.method, path: url, signal }
  if (Object.keys(headers).length > 0) merged.headers = headers
  if (request.body !== undefined) merged.body = request.body
  return merged
}

function buildUrl(baseUrl: string, request: ApiRequest): string {
  const path = request.path.startsWith('/') ? request.path : `/${request.path}`
  const url = new URL(`${baseUrl}${path}`)
  if (request.query) {
    for (const [key, value] of Object.entries(request.query)) {
      if (value === undefined) continue
      url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function normalizeBaseUrl(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  if (trimmed.length === 0) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new ApiError({ kind: 'not-configured', message: 'Invalid API base URL.' })
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiError({ kind: 'not-configured', message: 'API base URL must use http or https.' })
  }
  return parsed.toString().replace(/\/+$/, '')
}

function clampTimeout(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TIMEOUT_MS
  return Math.min(Math.max(Math.round(value), MIN_TIMEOUT_MS), MAX_TIMEOUT_MS)
}
