import { redact } from './redaction'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVEL_WEIGHT: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void
  info(message: string, meta?: Record<string, unknown>): void
  warn(message: string, meta?: Record<string, unknown>): void
  error(message: string, meta?: Record<string, unknown>): void
}

export type LogSink = (level: LogLevel, message: string, meta: Record<string, unknown> | undefined) => void

export interface LoggerOptions {
  level?: LogLevel
  sink?: LogSink
}

const consoleSink: LogSink = (level, message, meta) => {
  const writer = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log
  if (meta === undefined) writer(`[${level}] ${message}`)
  else writer(`[${level}] ${message}`, meta)
}

const silentSink: LogSink = () => {}

/**
 * Logger that masks sensitive values before they reach the sink.
 */
export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? 'info'
  const sink = options.sink ?? consoleSink
  const threshold = LEVEL_WEIGHT[level]

  const emit = (entryLevel: LogLevel, message: string, meta?: Record<string, unknown>): void => {
    if (LEVEL_WEIGHT[entryLevel] < threshold) return
    sink(entryLevel, message, meta === undefined ? undefined : (redact(meta) as Record<string, unknown>))
  }

  return {
    debug: (message, meta) => emit('debug', message, meta),
    info: (message, meta) => emit('info', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    error: (message, meta) => emit('error', message, meta),
  }
}

export function createSilentLogger(): Logger {
  return createLogger({ level: 'error', sink: silentSink })
}
