import type { ApiResponse, ApiTransport } from './types'

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>

/**
 * Default transport. It only performs the HTTP call and normalises the response;
 * error classification and timeouts live in the client.
 */
export function createFetchTransport(fetchImpl?: FetchLike): ApiTransport {
  return async (request) => {
    const fetchFn: FetchLike = fetchImpl ?? ((input, init) => globalThis.fetch(input, init))

    const init: RequestInit = {
      method: request.method,
      headers: { ...request.headers },
    }
    if (request.body !== undefined) {
      init.body = JSON.stringify(request.body)
      init.headers = { ...request.headers, 'content-type': 'application/json' }
    }
    if (request.signal) init.signal = request.signal

    const response = await fetchFn(request.path, init)
    const text = await response.text()
    const data: unknown = text.length === 0 ? null : JSON.parse(text)

    const headers: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      headers[key] = value
    })

    return { status: response.status, data, headers } satisfies ApiResponse<unknown>
  }
}
