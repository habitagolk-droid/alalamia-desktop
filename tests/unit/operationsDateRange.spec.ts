import { describe, expect, it } from 'vitest'
import {
  addLocalDays,
  inclusiveDaySpan,
  resolveDateRange,
  startOfLocalDay,
  validateDateRange,
} from '@/operations/dateRange'

const NOW = new Date(2026, 0, 15, 10, 30, 0, 0)

describe('date range presets', () => {
  it('resolves today as the full local day', () => {
    const range = resolveDateRange('today', NOW)
    expect(range.from.getFullYear()).toBe(2026)
    expect(range.from.getMonth()).toBe(0)
    expect(range.from.getDate()).toBe(15)
    expect(range.from.getHours()).toBe(0)
    expect(range.from.getMinutes()).toBe(0)
    expect(range.to.getDate()).toBe(15)
    expect(range.to.getHours()).toBe(23)
    expect(range.to.getMinutes()).toBe(59)
    expect(inclusiveDaySpan(range.from, range.to)).toBe(1)
  })

  it('resolves the last seven days inclusive of today', () => {
    const range = resolveDateRange('last7Days', NOW)
    expect(range.from.getDate()).toBe(9)
    expect(range.from.getMonth()).toBe(0)
    expect(inclusiveDaySpan(range.from, range.to)).toBe(7)
  })

  it('resolves the last thirty days inclusive of today', () => {
    const range = resolveDateRange('last30Days', NOW)
    expect(range.from.getFullYear()).toBe(2025)
    expect(range.from.getMonth()).toBe(11)
    expect(range.from.getDate()).toBe(17)
    expect(inclusiveDaySpan(range.from, range.to)).toBe(30)
  })

  it('resolves this month from the first day to today', () => {
    const range = resolveDateRange('thisMonth', NOW)
    expect(range.from.getDate()).toBe(1)
    expect(range.from.getHours()).toBe(0)
    expect(range.to.getDate()).toBe(15)
    expect(inclusiveDaySpan(range.from, range.to)).toBe(15)
  })
})

describe('local calendar helpers', () => {
  it('moves across month boundaries without losing the time of day', () => {
    const next = addLocalDays(new Date(2026, 0, 31, 8, 0, 0, 0), 1)
    expect(next.getMonth()).toBe(1)
    expect(next.getDate()).toBe(1)
    expect(next.getHours()).toBe(8)
  })

  it('normalises to the start of the local day', () => {
    const start = startOfLocalDay(new Date(2026, 5, 2, 23, 59, 59, 999))
    expect(start.getDate()).toBe(2)
    expect(start.getHours()).toBe(0)
    expect(start.getMinutes()).toBe(0)
    expect(start.getSeconds()).toBe(0)
    expect(start.getMilliseconds()).toBe(0)
  })
})

describe('date range validation', () => {
  it('rejects invalid dates', () => {
    expect(validateDateRange(new Date('invalid'), new Date())).toEqual({
      valid: false,
      issue: 'invalid-date',
    })
  })

  it('rejects a reversed range', () => {
    const from = new Date(2026, 0, 15)
    const to = new Date(2026, 0, 14)
    expect(validateDateRange(from, to)).toEqual({ valid: false, issue: 'order' })
  })

  it('rejects ranges longer than the allowed maximum', () => {
    const from = new Date(2026, 0, 1)
    const to = new Date(2026, 0, 3)
    expect(validateDateRange(from, to, 2)).toEqual({ valid: false, issue: 'too-long' })
  })

  it('accepts a single day and an exact maximum span', () => {
    const day = new Date(2026, 0, 15)
    expect(validateDateRange(day, day)).toEqual({ valid: true })
    expect(validateDateRange(new Date(2026, 0, 1), new Date(2026, 0, 2), 2)).toEqual({
      valid: true,
    })
  })

  it('falls back to the default maximum for a non-finite or non-positive limit', () => {
    const from = new Date(2026, 0, 1)
    const to = new Date(2026, 0, 3)
    expect(validateDateRange(from, to, Number.NaN)).toEqual({ valid: true })
    expect(validateDateRange(from, to, 0)).toEqual({ valid: true })
  })
})
