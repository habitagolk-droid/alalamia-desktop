export const REDACTED = '[REDACTED]'
export const REDACTED_URL = '[REDACTED_URL]'

const SENSITIVE_KEY =
  /(pass(word|phrase)?|secret|token|authorization|auth|cookie|session|credential|api[-_]?key|bearer)/i

const MAX_DEPTH = 6

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key)
}

/**
 * Returns a copy of the value with sensitive entries masked. Cyclic structures and
 * deeply nested values are truncated instead of being walked forever.
 */
export function redact(value: unknown, depth = 0): unknown {
  return redactInternal(value, depth, new WeakSet<object>())
}

function redactInternal(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    return String(value)
  }
  if (depth >= MAX_DEPTH) return '[TRUNCATED]'

  const objectValue = value as object
  if (seen.has(objectValue)) return '[CIRCULAR]'
  seen.add(objectValue)

  if (Array.isArray(value)) {
    return value.map((entry) => redactInternal(entry, depth + 1, seen))
  }

  if (value instanceof Date) return value.toISOString()
  if (value instanceof Error) {
    return { name: value.name, message: redactInternal(value.message, depth + 1, seen) }
  }

  const result: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    result[key] = isSensitiveKey(key) ? REDACTED : redactInternal(entry, depth + 1, seen)
  }
  return result
}

/**
 * Strips query string and credentials from a URL so it can be logged safely.
 */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.username = ''
    parsed.password = ''
    parsed.search = ''
    return parsed.toString()
  } catch {
    return REDACTED_URL
  }
}
