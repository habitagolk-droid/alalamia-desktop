import { invoke } from '@tauri-apps/api/core'
import { isTauriRuntime } from '@/lib/tauri'

export interface SessionVault {
  save(serialized: string): Promise<void>
  load(): Promise<string | null>
  clear(): Promise<void>
}

export class SecureStorageUnavailableError extends Error {
  constructor(message = 'Secure session storage is not available in this build.') {
    super(message)
    this.name = 'SecureStorageUnavailableError'
  }
}

/** The only storage mechanism allowed for session material: OS-level credential storage. */
export const SESSION_STORAGE_BACKEND = 'os-keychain' as const

/**
 * Runtime vault backed by the Rust credential-store commands (Windows Credential Manager).
 * Outside the Tauri runtime, and on platforms without a credential store, it fails closed:
 * there is no fallback to localStorage, sessionStorage, IndexedDB or text files.
 */
export function createSessionVault(): SessionVault {
  if (!isTauriRuntime()) {
    const unavailable = (): Promise<never> => Promise.reject(new SecureStorageUnavailableError())
    return { save: unavailable, load: unavailable, clear: unavailable }
  }

  return {
    async save(serialized: string): Promise<void> {
      await invoke('vault_save', { secret: serialized })
    },
    async load(): Promise<string | null> {
      const stored = await invoke<string | null>('vault_load')
      return typeof stored === 'string' && stored.length > 0 ? stored : null
    },
    async clear(): Promise<void> {
      await invoke('vault_clear')
    },
  }
}

/**
 * Test-only in-memory vault. Must never be wired into application code: it keeps session
 * material in process memory for assertions and disappears with the test.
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
