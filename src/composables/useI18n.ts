import { computed, type ComputedRef } from 'vue'
import { dictionaries, type LocaleCode, type MessageKey } from '@/locales'
import { useAppStore } from '@/stores/app'

export interface UseI18n {
  locale: ComputedRef<LocaleCode>
  direction: ComputedRef<'rtl' | 'ltr'>
  isRtl: ComputedRef<boolean>
  t: (key: MessageKey) => string
  setLocale: (locale: LocaleCode) => void
}

export function useI18n(): UseI18n {
  const store = useAppStore()

  const locale = computed(() => store.locale)
  const direction = computed(() => store.direction)
  const isRtl = computed(() => store.isRtl)
  const t = (key: MessageKey): string => dictionaries[locale.value][key]

  return { locale, direction, isRtl, t, setLocale: store.setLocale }
}
