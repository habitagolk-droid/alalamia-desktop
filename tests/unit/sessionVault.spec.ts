import { describe, expect, it, vi } from 'vitest'
import {
  SESSION_STORAGE_BACKEND,
  SecureStorageUnavailableError,
  createMemoryVault,
  createSessionVault,
} from '@/auth/sessionVault'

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

  it('fails closed at runtime instead of using an insecure fallback', async () => {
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
})
