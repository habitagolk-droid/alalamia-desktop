export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequest<Body = unknown> {
  method: HttpMethod
  /** Absolute URL once it leaves the client; relative paths are resolved against the configured base URL. */
  path: string
  query?: Readonly<Record<string, string | number | boolean | undefined>>
  body?: Body
  headers?: Readonly<Record<string, string>>
  signal?: AbortSignal
  timeoutMs?: number
}

export interface ApiResponse<Data = unknown> {
  status: number
  data: Data
  headers: Record<string, string>
}

export type ApiTransport = (request: ApiRequest) => Promise<ApiResponse<unknown>>
