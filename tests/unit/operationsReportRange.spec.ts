import { describe, expect, it } from 'vitest'
import {
  customReportRange,
  formatDateInput,
  parseLocalDateInput,
  selectReportRange,
  toUtcReportRange,
} from '@/operations/reportRange'

const NOW = new Date(2026, 10, 28, 15, 30, 45, 250)

describe('report range presets', () => {
  it('covers the current local day for "today"', () => {
    const range = selectReportRange('today', NOW)

    expect(range.from.getFullYear()).toBe(2026)
    expect(range.from.getMonth()).toBe(10)
    expect(range.from.getDate()).toBe(28)
    expect(range.from.getHours()).toBe(0)
    expect(range.from.getMinutes()).toBe(0)
    expect(range.to.getHours()).toBe(23)
    expect(range.to.getMinutes()).toBe(59)
    expect(range.to.getSeconds()).toBe(59)
    expect(range.to.getMilliseconds()).toBe(999)
  })

  it('uses inclusive seven and thirty day windows', () => {
    const seven = selectReportRange('last7Days', NOW)
    const thirty = selectReportRange('last30Days', NOW)

    expect(formatDateInput(seven.from)).toBe('2026-11-22')
    expect(formatDateInput(seven.to)).toBe('2026-11-28')
    expect(formatDateInput(thirty.from)).toBe('2026-10-30')
    expect(formatDateInput(thirty.to)).toBe('2026-11-28')
  })

  it('starts "this month" on the first local day and ends today', () => {
    const range = selectReportRange('thisMonth', NOW)

    expect(formatDateInput(range.from)).toBe('2026-11-01')
    expect(formatDateInput(range.to)).toBe('2026-11-28')
  })
})

describe('custom report range', () => {
  it('parses valid local start and end boundaries', () => {
    const result = customReportRange('2026-01-05', '2026-01-09')

    expect(result.issue).toBeNull()
    expect(result.range).not.toBeNull()
    expect(formatDateInput(result.range!.from)).toBe('2026-01-05')
    expect(result.range!.from.getHours()).toBe(0)
    expect(formatDateInput(result.range!.to)).toBe('2026-01-09')
    expect(result.range!.to.getHours()).toBe(23)
  })

  it('rejects malformed and overflowing calendar dates', () => {
    expect(parseLocalDateInput('2026-2-3', 'start')).toBeNull()
    expect(parseLocalDateInput('2026-02-30', 'start')).toBeNull()
    expect(customReportRange('', '2026-01-09')).toEqual({
      range: null,
      issue: 'invalid-date',
    })
  })

  it('rejects a start date after the end date', () => {
    expect(customReportRange('2026-02-10', '2026-02-01')).toEqual({
      range: null,
      issue: 'order',
    })
  })

  it('caps the range at 366 inclusive days', () => {
    expect(customReportRange('2025-01-01', '2026-01-01').issue).toBeNull()
    expect(customReportRange('2025-01-01', '2026-01-02')).toEqual({
      range: null,
      issue: 'too-long',
    })
  })
})

describe('report range serialisation', () => {
  it('formats dates for native inputs and parses them back', () => {
    expect(formatDateInput(new Date(2026, 0, 9))).toBe('2026-01-09')
    expect(formatDateInput(parseLocalDateInput('2026-01-09', 'start')!)).toBe('2026-01-09')
  })

  it('exposes UTC instants without changing the selected instants', () => {
    const range = selectReportRange('today', NOW)
    const utc = toUtcReportRange(range)

    expect(utc).toEqual({
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    })
    expect(new Date(utc.from).getTime()).toBe(range.from.getTime())
  })
})
