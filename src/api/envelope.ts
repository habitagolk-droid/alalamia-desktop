import { ApiError } from './errors'

/**
 * The business API answers every collection with `{ data: [...], meta: {...} }` and every
 * single record with `{ data: {...} }`. These helpers validate that envelope once so pages
 * only deal with typed rows.
 */
export interface ListMeta {
  currentPage: number
  perPage: number
  total: number
  lastPage: number
}

export interface ListEnvelope<T> {
  items: readonly T[]
  meta: ListMeta
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function readNumber(source: Record<string, unknown>, key: string): number {
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function parseListEnvelope<T>(body: unknown, row: (entry: Record<string, unknown>) => T): ListEnvelope<T> {
  const root = asRecord(body)
  if (root === null || !Array.isArray(root.data)) {
    throw new ApiError({ kind: 'parse', message: 'Expected a { data: [] } collection envelope.' })
  }
  const meta = asRecord(root.meta) ?? {}
  const items = root.data.map((entry) => {
    const record = asRecord(entry)
    if (record === null) {
      throw new ApiError({ kind: 'parse', message: 'Expected every collection entry to be an object.' })
    }
    return row(record)
  })
  return {
    items,
    meta: {
      currentPage: readNumber(meta, 'current_page'),
      perPage: readNumber(meta, 'per_page'),
      total: readNumber(meta, 'total'),
      lastPage: readNumber(meta, 'last_page'),
    },
  }
}

export function parseDataEnvelope<T>(body: unknown, record: (value: Record<string, unknown>) => T): T {
  const root = asRecord(body)
  const data = root === null ? null : asRecord(root.data)
  if (data === null) {
    throw new ApiError({ kind: 'parse', message: 'Expected a { data: {} } object envelope.' })
  }
  return record(data)
}

export function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Integer field where a missing/malformed value means "the backend did not report it". */
export function integer(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : null
}

/** Counter field, defaulting to zero only when the key is absent from a well-formed object. */
export function counter(value: unknown): number {
  return integer(value) ?? 0
}
