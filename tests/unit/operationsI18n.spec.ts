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

    const arabic = t('readiness.missingSummary', { count: 3 })
    expect(arabic).toContain('3')
    expect(arabic).not.toContain('{count}')

    store.setLocale('en')
    const english = t('readiness.missingSummary', { count: 4 })
    expect(english).toContain('4')
    expect(english).not.toContain('{count}')
    expect(english).toContain('Required operations')

    store.setLocale('ar')
    expect(t('readiness.missingSummary', { count: 1 })).not.toContain('Required operations')
  })
})
