export type DateRangePreset = 'today' | 'last7Days' | 'last30Days' | 'thisMonth'

export interface DateRange {
  readonly from: Date
  readonly to: Date
}

export type DateRangeIssue = 'invalid-date' | 'order' | 'too-long'

export interface DateRangeValidation {
  readonly valid: boolean
  readonly issue?: DateRangeIssue
}

export const MAX_RANGE_DAYS = 366
const MS_PER_DAY = 86_400_000

export function startOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 0, 0, 0, 0)
}

export function endOfLocalDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 23, 59, 59, 999)
}

export function addLocalDays(value: Date, days: number): Date {
  return new Date(
    value.getFullYear(),
    value.getMonth(),
    value.getDate() + days,
    value.getHours(),
    value.getMinutes(),
    value.getSeconds(),
    value.getMilliseconds(),
  )
}

/** Inclusive number of calendar days between two local dates. */
export function inclusiveDaySpan(from: Date, to: Date): number {
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.floor((toUtc - fromUtc) / MS_PER_DAY) + 1
}

export function resolveDateRange(
  preset: DateRangePreset,
  now: Date = new Date(),
): DateRange {
  switch (preset) {
    case 'today':
      return { from: startOfLocalDay(now), to: endOfLocalDay(now) }
    case 'last7Days':
      return { from: addLocalDays(startOfLocalDay(now), -6), to: endOfLocalDay(now) }
    case 'last30Days':
      return { from: addLocalDays(startOfLocalDay(now), -29), to: endOfLocalDay(now) }
    case 'thisMonth':
      return { from: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0), to: endOfLocalDay(now) }
  }
}

export function validateDateRange(
  from: Date,
  to: Date,
  maxDays: number = MAX_RANGE_DAYS,
): DateRangeValidation {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return { valid: false, issue: 'invalid-date' }
  }
  if (from.getTime() > to.getTime()) {
    return { valid: false, issue: 'order' }
  }
  const limit = Number.isFinite(maxDays) && maxDays >= 1 ? Math.floor(maxDays) : MAX_RANGE_DAYS
  if (inclusiveDaySpan(from, to) > limit) {
    return { valid: false, issue: 'too-long' }
  }
  return { valid: true }
}
