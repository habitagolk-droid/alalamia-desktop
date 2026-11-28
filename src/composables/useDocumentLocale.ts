import { watchEffect } from 'vue'
import { useAppStore } from '@/stores/app'

/** Keeps <html lang> and <html dir> in sync with the selected locale. */
export function useDocumentLocale(): void {
  const store = useAppStore()

  watchEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.lang = store.locale
    document.documentElement.dir = store.direction
  })
}
