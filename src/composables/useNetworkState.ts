import { readonly, ref, type Ref } from 'vue'

const online = ref(true)
let installed = false

function readNavigator(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true
  return navigator.onLine
}

function install(): void {
  if (installed || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  installed = true
  online.value = readNavigator()
  window.addEventListener('online', () => {
    online.value = true
  })
  window.addEventListener('offline', () => {
    online.value = false
  })
}

/**
 * Connectivity as reported by the OS/webview. It is only a hint: the backend stays the
 * authority, so a failed request is never suppressed because the banner is hidden.
 */
export function useNetworkState(): { online: Readonly<Ref<boolean>> } {
  install()
  return { online: readonly(online) as Readonly<Ref<boolean>> }
}

/** Test hook: simulates an offline window without dispatching DOM events. */
export function setNetworkOnline(value: boolean): void {
  installed = true
  online.value = value
}
