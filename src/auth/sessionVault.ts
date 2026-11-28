export interface SessionVault {
  save(serialized: string): Promise<void>
  load(): Promise<string | null>
  clear(): Promise<void>
}

export class SecureStorageUnavailableError extends Error {
  constructor(
    message = 'Secure session storage backend is not available in this build.',
  ) {
    super(message)
    this.name = 'SecureStorageUnavailableError'
  }
}

/** The only storage mechanism allowed for session material: OS-level credential storage. */
export const SESSION_STORAGE_BACKEND = 'os-keychain' as const

/**
 * Runtime vault. It fails closed on purpose: until the OS keychain backend
 * (Windows Credential Manager) is implemented and the session contract is documented,
 * nothing may be persisted. There is deliberately no fallback to localStorage,
 * sessionStorage, IndexedDB or text files.
 */
export function createSessionVault(): SessionVault {
  const unavailable = (): Promise<never> =>
    Promise.reject(new SecureStorageUnavailableError())

  return {
    save: unavailable,
    load: unavailable,
    clear: unavailable,
  }
}

/**
 * Test-only in-memory vault. Must never be wired into application code: it keeps
 * session material in process memory for assertions and disappears with the test.
 */
export function createMemoryVault(): SessionVault & { peek(): string | null } {
  let value: string | null = null

  return {
    async save(serialized: string): Promise<void> {
      value = serialized
    },
    async load(): Promise<string | null> {
      return value
    },
    async clear(): Promise<void> {
      value = null
    },
    peek(): string | null {
      return value
    },
  }
}
