<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { DateRange, DateRangeIssue } from '@/operations/dateRange'
import { useOperationsI18n, type OperationsMessageKey } from '@/operations/i18n'
import {
  customReportRange,
  formatDateInput,
  selectReportRange,
  type ReportRangePreset,
} from '@/operations/reportRange'

const emit = defineEmits<{ 'update:range': [range: DateRange | null] }>()

const { t } = useOperationsI18n()
const id = useId()

const PRESETS: readonly { value: ReportRangePreset; labelKey: OperationsMessageKey }[] = [
  { value: 'today', labelKey: 'range.preset.today' },
  { value: 'last7Days', labelKey: 'range.preset.last7Days' },
  { value: 'last30Days', labelKey: 'range.preset.last30Days' },
  { value: 'thisMonth', labelKey: 'range.preset.thisMonth' },
]

const initialNow = new Date()
const initial = selectReportRange('last30Days', initialNow)
const now = ref(initialNow)
const preset = ref<ReportRangePreset | 'custom'>('last30Days')
const fromValue = ref(formatDateInput(initial.from))
const toValue = ref(formatDateInput(initial.to))

let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  clock = setInterval(() => {
    now.value = new Date()
  }, 60_000)
})
onBeforeUnmount(() => {
  if (clock !== undefined) clearInterval(clock)
})

function syncPresetInputs(): void {
  if (preset.value === 'custom') return
  const next = selectReportRange(preset.value, now.value)
  fromValue.value = formatDateInput(next.from)
  toValue.value = formatDateInput(next.to)
}

watch(now, syncPresetInputs)

const custom = computed(() => customReportRange(fromValue.value, toValue.value))
const range = computed<DateRange | null>(() =>
  preset.value === 'custom' ? custom.value.range : selectReportRange(preset.value, now.value),
)
const issue = computed<DateRangeIssue | null>(() =>
  preset.value === 'custom' ? custom.value.issue : null,
)
const issueKey = computed<OperationsMessageKey | null>(() =>
  issue.value === null ? null : (`range.error.${issue.value}` as OperationsMessageKey),
)
const summary = computed(() =>
  range.value === null
    ? ''
    : t('range.selected', {
        from: formatDateInput(range.value.from),
        to: formatDateInput(range.value.to),
      }),
)
const rangeKey = computed(() =>
  range.value === null
    ? 'invalid'
    : `${range.value.from.getTime()}-${range.value.to.getTime()}`,
)

watch(rangeKey, () => emit('update:range', range.value), { immediate: true })

function applyPreset(value: ReportRangePreset): void {
  const next = selectReportRange(value, now.value)
  fromValue.value = formatDateInput(next.from)
  toValue.value = formatDateInput(next.to)
  preset.value = value
}

function onDateInput(edge: 'from' | 'to', event: Event): void {
  const value = (event.target as HTMLInputElement).value
  if (edge === 'from') fromValue.value = value
  else toValue.value = value
  preset.value = 'custom'
}
</script>

<template>
  <section
    data-testid="report-range-filter"
    :aria-label="t('range.title')"
    class="rounded-xl border border-slate-200 bg-white p-4"
  >
    <h2 class="text-sm font-semibold text-slate-900">{{ t('range.title') }}</h2>

    <div
      class="mt-3 flex flex-wrap gap-2"
      role="group"
      :aria-label="t('range.presetLabel')"
    >
      <button
        v-for="item in PRESETS"
        :key="item.value"
        type="button"
        :data-testid="`range-preset-${item.value}`"
        :aria-pressed="preset === item.value"
        class="rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        :class="
          preset === item.value
            ? 'border-brand-600 bg-brand-50 text-brand-700'
            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
        "
        @click="applyPreset(item.value)"
      >
        {{ t(item.labelKey) }}
      </button>
    </div>

    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      <label class="text-xs font-medium text-slate-600" :for="`${id}-from`">
        {{ t('range.from') }}
        <input
          :id="`${id}-from`"
          type="date"
          dir="ltr"
          :value="fromValue"
          :aria-invalid="issue !== null"
          :aria-describedby="issue === null ? `${id}-note` : `${id}-note ${id}-error`"
          class="mt-1 block w-full rounded-lg border px-3 py-2 font-mono text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          :class="issue === null ? 'border-slate-200' : 'border-red-400'"
          @input="onDateInput('from', $event)"
        />
      </label>

      <label class="text-xs font-medium text-slate-600" :for="`${id}-to`">
        {{ t('range.to') }}
        <input
          :id="`${id}-to`"
          type="date"
          dir="ltr"
          :value="toValue"
          :aria-invalid="issue !== null"
          :aria-describedby="issue === null ? `${id}-note` : `${id}-note ${id}-error`"
          class="mt-1 block w-full rounded-lg border px-3 py-2 font-mono text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          :class="issue === null ? 'border-slate-200' : 'border-red-400'"
          @input="onDateInput('to', $event)"
        />
      </label>
    </div>

    <p
      v-if="issueKey !== null"
      :id="`${id}-error`"
      data-testid="range-error"
      role="alert"
      class="mt-2 text-xs font-medium text-red-700"
    >
      {{ t(issueKey) }}
    </p>

    <p
      v-if="summary.length > 0"
      data-testid="range-summary"
      aria-live="polite"
      aria-atomic="true"
      class="mt-3 font-mono text-xs text-slate-600"
    >
      {{ summary }}
    </p>

    <p :id="`${id}-note`" class="mt-2 text-xs leading-5 text-slate-500">
      {{ t('range.noData') }}
    </p>
  </section>
</template>
