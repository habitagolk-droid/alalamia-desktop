import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SESSION_STORAGE_BACKEND,
  SecureStorageUnavailableError,
  createMemoryVault,
  createSessionVault,
} from '@/auth/sessionVault'

const invoke = vi.fn()

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invoke(...args),
}))

afterEach(() => {
  invoke.mockReset()
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__
})

describe('session vault', () => {
  it('keeps the memory vault usable for tests', async () => {
    const vault = createMemoryVault()
    expect(await vault.load()).toBeNull()

    await vault.save('opaque-session')
    expect(await vault.load()).toBe('opaque-session')
    expect(vault.peek()).toBe('opaque-session')

    await vault.clear()
    expect(await vault.load()).toBeNull()
  })

  it('fails closed outside Tauri instead of using an insecure fallback', async () => {
    const localSet = vi.spyOn(Storage.prototype, 'setItem')
    const vault = createSessionVault()

    await expect(vault.save('token')).rejects.toBeInstanceOf(SecureStorageUnavailableError)
    await expect(vault.load()).rejects.toBeInstanceOf(SecureStorageUnavailableError)
    await expect(vault.clear()).rejects.toBeInstanceOf(SecureStorageUnavailableError)

    expect(localSet).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
    expect(SESSION_STORAGE_BACKEND).toBe('os-keychain')
  })

  it('delegates to the Rust credential commands when running inside Tauri', async () => {
    ;(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
    invoke.mockResolvedValueOnce(undefined).mockResolvedValueOnce('stored-token').mockResolvedValueOnce(undefined)

    const vault = createSessionVault()

    await vault.save('stored-token')
    expect(invoke).toHaveBeenNthCalledWith(1, 'vault_save', { secret: 'stored-token' })

    await expect(vault.load()).resolves.toBe('stored-token')
    expect(invoke).toHaveBeenNthCalledWith(2, 'vault_load')

    await vault.clear()
    expect(invoke).toHaveBeenNthCalledWith(3, 'vault_clear')
    expect(window.localStorage.length).toBe(0)
  })

  it('never falls back to webview storage when the Rust store rejects', async () => {
    ;(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
    invoke.mockRejectedValueOnce(new Error('credential_store_unavailable'))

    const vault = createSessionVault()

    await expect(vault.save('token')).rejects.toBeTruthy()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
  })
})
