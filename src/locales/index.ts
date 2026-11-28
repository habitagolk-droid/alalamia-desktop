import { ar, type MessageKey } from './ar'
import { en } from './en'

export type LocaleCode = 'ar' | 'en'
export type { MessageKey }

export const DEFAULT_LOCALE: LocaleCode = 'ar'

export const dictionaries: Readonly<Record<LocaleCode, Readonly<Record<MessageKey, string>>>> = {
  ar,
  en,
}

export const localeDirection: Readonly<Record<LocaleCode, 'rtl' | 'ltr'>> = {
  ar: 'rtl',
  en: 'ltr',
}

export function translate(locale: LocaleCode, key: MessageKey): string {
  return dictionaries[locale][key]
}
