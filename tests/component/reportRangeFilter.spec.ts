import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ReportRangeFilter from '@/components/operations/ReportRangeFilter.vue'
import { operationsDictionaries } from '@/operations/i18n'
import { formatDateInput, selectReportRange } from '@/operations/reportRange'
import type { DateRange } from '@/operations/dateRange'
import { useAppStore } from '@/stores/app'

const ar = operationsDictionaries.ar
let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.useRealTimers()
})

function mountFilter(locale: 'ar' | 'en' = 'ar'): VueWrapper {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAppStore().setLocale(locale)
  return mount(ReportRangeFilter, { global: { plugins: [pinia] } })
}

function lastRange(target: VueWrapper): DateRange | null {
  const events = target.emitted('update:range')
  return (events?.at(-1)?.[0] as DateRange | null | undefined) ?? null
}

describe('report range filter', () => {
  it('starts on the last 30 days and emits the selected local range', () => {
    wrapper = mountFilter()
    const expected = selectReportRange('last30Days')
    const range = lastRange(wrapper)

    expect(wrapper.get('[data-testid="range-preset-last30Days"]').attributes('aria-pressed')).toBe(
      'true',
    )
    expect(range).not.toBeNull()
    expect(formatDateInput(range!.from)).toBe(formatDateInput(expected.from))
    expect(formatDateInput(range!.to)).toBe(formatDateInput(expected.to))
    expect(wrapper.get('[data-testid="range-summary"]').text()).toContain(
      formatDateInput(expected.from),
    )
  })

  it('applies every preset and updates the accessible pressed state', async () => {
    wrapper = mountFilter()

    for (const preset of ['today', 'last7Days', 'last30Days', 'thisMonth'] as const) {
      await wrapper.get(`[data-testid="range-preset-${preset}"]`).trigger('click')
      expect(
        wrapper.get(`[data-testid="range-preset-${preset}"]`).attributes('aria-pressed'),
      ).toBe('true')
      expect(lastRange(wrapper)?.from.getTime()).toBe(selectReportRange(preset).from.getTime())
    }
  })

  it('reports ordering errors and withholds the range until the dates are valid', async () => {
    wrapper = mountFilter()
    const inputs = wrapper.findAll('input[type="date"]')

    await inputs[0]!.setValue('2030-01-10')
    await inputs[1]!.setValue('2030-01-05')

    expect(wrapper.get('[data-testid="range-error"]').text()).toBe(ar['range.error.order'])
    expect(wrapper.get('[data-testid="range-error"]').attributes('role')).toBe('alert')
    expect(inputs[0]!.attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="range-summary"]').exists()).toBe(false)
    expect(lastRange(wrapper)).toBeNull()

    await inputs[1]!.setValue('2030-01-20')
    expect(wrapper.find('[data-testid="range-error"]').exists()).toBe(false)
    expect(inputs[0]!.attributes('aria-invalid')).toBe('false')
    expect(formatDateInput(lastRange(wrapper)!.to)).toBe('2030-01-20')
  })

  it('rejects an empty custom date instead of inventing one', async () => {
    wrapper = mountFilter()
    const inputs = wrapper.findAll('input[type="date"]')

    await inputs[0]!.setValue('')

    expect(wrapper.get('[data-testid="range-error"]').text()).toBe(ar['range.error.invalid-date'])
    expect(lastRange(wrapper)).toBeNull()
  })

  it('renders English labels and keeps the no-data disclosure visible', () => {
    wrapper = mountFilter('en')
    const text = wrapper.text()

    expect(text).toContain(operationsDictionaries.en['range.title'])
    expect(text).toContain(operationsDictionaries.en['range.noData'])
    expect(text).not.toContain(ar['range.title'])
    expect(wrapper.findAll('input[type="date"]')).toHaveLength(2)
  })
})

describe('report range filter clock consistency', () => {
  it('keeps preset input dates aligned with the preset after midnight', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 31, 23, 59, 30))
    wrapper = mountFilter()

    const inputs = wrapper.findAll('input[type="date"]')
    expect((inputs[0]!.element as HTMLInputElement).value).toBe('2026-01-02')
    expect((inputs[1]!.element as HTMLInputElement).value).toBe('2026-01-31')

    vi.setSystemTime(new Date(2026, 1, 1, 0, 0, 10))
    vi.advanceTimersByTime(60_000)
    await nextTick()

    expect((inputs[0]!.element as HTMLInputElement).value).toBe('2026-01-03')
    expect((inputs[1]!.element as HTMLInputElement).value).toBe('2026-02-01')
    expect(formatDateInput(lastRange(wrapper)!.from)).toBe('2026-01-03')
    expect(formatDateInput(lastRange(wrapper)!.to)).toBe('2026-02-01')
  })

  it('does not overwrite a custom range when the clock advances', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 31, 23, 59, 30))
    wrapper = mountFilter()

    const inputs = wrapper.findAll('input[type="date"]')
    await inputs[0]!.setValue('2026-01-05')
    await inputs[1]!.setValue('2026-01-09')

    vi.setSystemTime(new Date(2026, 1, 1, 0, 0, 10))
    vi.advanceTimersByTime(60_000)
    await nextTick()

    expect((inputs[0]!.element as HTMLInputElement).value).toBe('2026-01-05')
    expect((inputs[1]!.element as HTMLInputElement).value).toBe('2026-01-09')
  })

  it('does not re-emit an unchanged range on every clock tick', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 31, 10, 0, 0))
    wrapper = mountFilter()

    const before = wrapper.emitted('update:range')?.length ?? 0
    vi.advanceTimersByTime(60_000)
    await nextTick()

    expect(wrapper.emitted('update:range')?.length ?? 0).toBe(before)
  })

  it('announces the selected range politely and keeps dates LTR', () => {
    wrapper = mountFilter()
    const summary = wrapper.get('[data-testid="range-summary"]')

    expect(summary.attributes('aria-live')).toBe('polite')
    expect(summary.attributes('aria-atomic')).toBe('true')
    for (const input of wrapper.findAll('input[type="date"]')) {
      expect(input.attributes('dir')).toBe('ltr')
    }
  })
})
