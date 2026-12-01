<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Skeleton from 'primevue/skeleton'
import PageHeader from '@/components/ui/PageHeader.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import ReportRangeFilter from '@/components/operations/ReportRangeFilter.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toStoreSummary, type StoreSummary } from '@/modules/shared/models'
import { toUtcReportRange } from '@/operations/reportRange'
import type { DateRange } from '@/operations/dateRange'
import { useResourceQuery } from '@/queries/useResourceQuery'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{ reader?: (storeId: string, signal?: AbortSignal) => Promise<unknown> }>()

const { t } = useI18n()
const modules = ['reports'] as const
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)

const range = ref<DateRange | null>(null)
const window = computed(() => (range.value === null ? null : toUtcReportRange(range.value)))
const rangeKey = computed(() => (window.value === null ? 'all' : `${window.value.from}..${window.value.to}`))

const { state, isFetching, refresh } = useResourceQuery<StoreSummary>({
  key: ['reports', 'summary', storeId.value, rangeKey.value],
  enabled: storeId.value !== null,
  fetcher: async (signal) => {
    const store = storeId.value
    if (store === null) throw new Error('no_active_store')
    const body = props.reader
      ? await props.reader(store, signal)
      : await domainServices.reports.summary<unknown>(store, {
          ...(signal ? { signal } : {}),
          ...(window.value === null ? {} : { query: { from: window.value.from, to: window.value.to } }),
        })
    return parseDataEnvelope(body, toStoreSummary)
  },
})

const summary = computed(() => state.value.data)
const resourceStatus = computed(() => {
  if (storeId.value === null) return 'auth' as const
  return state.value.status
})
const metrics = computed(() => {
  const data = summary.value
  if (data === null) return []
  return [
    { key: 'customers', label: t('reports.summary.customers'), value: data.customers },
    { key: 'conversations', label: t('reports.summary.conversations'), value: data.conversations },
    { key: 'messages', label: t('reports.summary.messages'), value: data.messages },
    { key: 'orders', label: t('reports.summary.orders'), value: data.orders },
  ]
})
const staffRows = computed<readonly Record<string, unknown>[]>(() =>
  (summary.value?.staff ?? []).map((entry) => ({
    name: entry.name,
    conversations: entry.conversations,
    closed: entry.closed,
  })),
)
const staffColumns: readonly TableColumn[] = [
  { key: 'name', labelKey: 'team.column.name' },
  { key: 'conversations', labelKey: 'reports.summary.conversations', ltr: true },
  { key: 'closed', labelKey: 'reports.summary.closed', ltr: true },
]
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.reports.title')" :description="t('page.reports.description')" />

    <ReportRangeFilter @update:range="(value) => { range = value }" />

    <div class="flex flex-wrap items-center gap-2">
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="isFetching"
        :disabled="storeId === null"
        data-testid="reports-refresh"
        @click="refresh()"
      />
      <span v-if="summary?.generatedAt" class="font-mono text-[11px] text-slate-400" dir="ltr" data-testid="reports-generated-at">
        {{ summary.generatedAt }}
      </span>
    </div>

    <ResourceSection
      :status="resourceStatus"
      :failure="state.failure"
      :empty-description="t('empty.reports')"
      @retry="refresh()"
    >
      <div class="space-y-4">
        <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="reports-metrics">
          <div v-for="metric in metrics" :key="metric.key" class="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <dt class="text-[11px] font-medium text-slate-500">{{ metric.label }}</dt>
            <dd class="mt-1 font-mono text-xl text-slate-900" dir="ltr" :data-testid="`report-${metric.key}`">
              {{ metric.value }}
            </dd>
          </div>
        </dl>

        <section class="space-y-2">
          <h2 class="text-sm font-semibold text-slate-800">{{ t('reports.summary.staff') }}</h2>
          <Skeleton v-if="state.status === 'loading'" height="4rem" data-testid="reports-loading" />
          <SimpleTable v-else :columns="staffColumns" :rows="staffRows" test-id="reports-staff-table" />
        </section>
      </div>
    </ResourceSection>

    <p class="text-[11px] leading-5 text-slate-400" data-testid="reports-export-unsupported">
      {{ t('reports.summary.exportUnsupported') }}
    </p>

    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
