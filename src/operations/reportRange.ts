import {
  endOfLocalDay,
  resolveDateRange,
  startOfLocalDay,
  validateDateRange,
  type DateRange,
  type DateRangeIssue,
  type DateRangePreset,
} from './dateRange'

export type ReportRangePreset = Exclude<DateRangePreset, 'custom'>

export interface UtcReportRange {
  readonly from: string
  readonly to: string
}

export interface CustomRangeResult {
  readonly range: DateRange | null
  readonly issue: DateRangeIssue | null
}

const DATE_INPUT = /^(\d{4})-(\d{2})-(\d{2})$/

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatDateInput(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

/** Parses a native date input as a local calendar day, rejecting overflow dates. */
export function parseLocalDateInput(value: string, edge: 'start' | 'end'): Date | null {
  const match = DATE_INPUT.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return edge === 'start' ? startOfLocalDay(date) : endOfLocalDay(date)
}

export function selectReportRange(
  preset: ReportRangePreset,
  now: Date = new Date(),
): DateRange {
  return resolveDateRange(preset, now)
}

export function customReportRange(fromValue: string, toValue: string): CustomRangeResult {
  const from = parseLocalDateInput(fromValue, 'start')
  const to = parseLocalDateInput(toValue, 'end')
  if (from === null || to === null) return { range: null, issue: 'invalid-date' }

  const validation = validateDateRange(from, to)
  if (!validation.valid) {
    return { range: null, issue: validation.issue ?? 'invalid-date' }
  }
  return { range: { from, to }, issue: null }
}

/** Converts an already validated local range into UTC instants for a future contract. */
export function toUtcReportRange(range: DateRange): UtcReportRange {
  return { from: range.from.toISOString(), to: range.to.toISOString() }
}
