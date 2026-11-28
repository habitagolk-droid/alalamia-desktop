import { describe, expect, it } from 'vitest'
import { ar } from '@/locales/ar'
import { en } from '@/locales/en'
import { dictionaries, localeDirection, translate } from '@/locales'

describe('locales', () => {
  it('keeps both dictionaries aligned', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ar).sort())
  })

  it('has no empty messages', () => {
    for (const [locale, dictionary] of Object.entries(dictionaries)) {
      for (const [key, value] of Object.entries(dictionary)) {
        expect(value.trim(), `${locale}:${key}`).not.toBe('')
      }
    }
  })

  it('translates shell labels in both languages', () => {
    expect(translate('ar', 'nav.orders')).toBe('الطلبات')
    expect(translate('en', 'nav.orders')).toBe('Orders')
    expect(translate('ar', 'status.placeholder')).toBe('غير متاحة بعد')
    expect(translate('en', 'status.placeholder')).toBe('Not available yet')
  })

  it('maps locales to directions', () => {
    expect(localeDirection.ar).toBe('rtl')
    expect(localeDirection.en).toBe('ltr')
  })
})
