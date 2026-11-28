import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { DEFAULT_LOCALE, localeDirection, type LocaleCode } from '@/locales'

/** Application shell state: sidebar visibility and interface locale. */
export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const locale = ref<LocaleCode>(DEFAULT_LOCALE)

  const direction = computed(() => localeDirection[locale.value])
  const isRtl = computed(() => direction.value === 'rtl')

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function setSidebarCollapsed(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed
  }

  function setLocale(next: LocaleCode): void {
    locale.value = next
  }

  return {
    sidebarCollapsed,
    locale,
    direction,
    isRtl,
    toggleSidebar,
    setSidebarCollapsed,
    setLocale,
  }
})
