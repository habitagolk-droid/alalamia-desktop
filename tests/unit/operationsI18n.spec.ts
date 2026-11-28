import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  operationsDictionaries,
  operationsModuleLabelKey,
  useOperationsI18n,
} from '@/operations/i18n'
import { MODULE_REQUIREMENTS, OPERATIONS_MODULES } from '@/operations/contracts'
import { useAppStore } from '@/stores/app'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('operations messages', () => {
  it('keeps Arabic and English key sets identical', () => {
    expect(Object.keys(operationsDictionaries.en).sort()).toEqual(
      Object.keys(operationsDictionaries.ar).sort(),
    )
  })

  it('has no blank message in either language', () => {
    for (const locale of ['ar', 'en'] as const) {
      for (const [key, value] of Object.entries(operationsDictionaries[locale])) {
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('keeps the English dictionary free of Arabic script', () => {
    for (const [key, value] of Object.entries(operationsDictionaries.en)) {
      expect(value, key).not.toMatch(/[\u0600-\u06FF]/)
    }
  })

  it('uses the same interpolation placeholders in both languages', () => {
    const placeholders = (value: string): readonly string[] =>
      (value.match(/\{\w+\}/g) ?? []).sort()

    for (const key of Object.keys(operationsDictionaries.ar) as Array<
      keyof typeof operationsDictionaries.ar
    >) {
      expect(placeholders(operationsDictionaries.en[key]), key).toEqual(
        placeholders(operationsDictionaries.ar[key]),
      )
    }
  })

  it('covers every report range issue with a message', () => {
    for (const issue of ['invalid-date', 'order', 'too-long'] as const) {
      expect(operationsDictionaries.ar[`range.error.${issue}`].trim().length).toBeGreaterThan(0)
      expect(operationsDictionaries.en[`range.error.${issue}`].trim().length).toBeGreaterThan(0)
    }
  })

  it('labels every module and requirement with non-empty text in both languages', () => {
    for (const locale of ['ar', 'en'] as const) {
      const dictionary = operationsDictionaries[locale]
      for (const module of OPERATIONS_MODULES) {
        expect(dictionary[operationsModuleLabelKey(module)].trim().length).toBeGreaterThan(0)
        for (const requirement of MODULE_REQUIREMENTS[module]) {
          expect(dictionary[requirement.labelKey].trim().length).toBeGreaterThan(0)
        }
      }
    }
  })

  it('interpolates parameters and follows the application locale', () => {
    const { t } = useOperationsI18n()
    const store = useAppStore()

    const arabic = t('readiness.overallSummary', { registered: 0, total: 3 })
    expect(arabic).toContain('0')
    expect(arabic).toContain('3')
    expect(arabic).not.toContain('{registered}')
    expect(arabic).not.toContain('{total}')

    store.setLocale('en')
    const english = t('readiness.overallSummary', { registered: 0, total: 4 })
    expect(english).toContain('4')
    expect(english).not.toContain('{total}')
    expect(english).toContain('Required operations')

    store.setLocale('ar')
    expect(t('readiness.overallSummary', { registered: 0, total: 1 })).not.toContain(
      'Required operations',
    )
  })
})
