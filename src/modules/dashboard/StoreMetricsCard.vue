<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Skeleton from 'primevue/skeleton'
import Button from 'primevue/button'
import { domainServices } from '@/api'
import { parseDataEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toStoreSummary, type StoreSummary } from '@/modules/shared/models'
import { useResourceQuery } from '@/queries/useResourceQuery'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{
  reader?: (storeId: string, signal?: AbortSignal) => Promise<unknown>
}>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)

const { state, isFetching, refresh } = useResourceQuery<StoreSummary>({
  key: ['reports', 'summary', storeId.value],
  enabled: storeId.value !== null,
  fetcher: async (signal) => {
    const store = storeId.value
    if (store === null) throw new Error('no_active_store')
    const body = props.reader
      ? await props.reader(store, signal)
      : await domainServices.reports.summary<unknown>(store, signal ? { signal } : {})
    return parseDataEnvelope(body, toStoreSummary)
  },
})

const summary = computed(() => state.value.data)
const tiles = computed(() => {
  const data = summary.value
  if (data === null) return []
  return [
    { key: 'customers', label: t('dashboard.metrics.customers'), value: data.customers, hint: `${data.customersActive}` },
    { key: 'conversations', label: t('dashboard.metrics.conversations'), value: data.conversations, hint: `${data.openNow}` },
    { key: 'messages', label: t('dashboard.metrics.messages'), value: data.messages, hint: null },
    { key: 'orders', label: t('dashboard.metrics.orders'), value: data.orders, hint: null },
    { key: 'notifications', label: t('dashboard.metrics.notifications'), value: data.notifications, hint: null },
    {
      key: 'first-response',
      label: t('reports.summary.avgFirstResponse'),
      value: data.averageFirstResponseSeconds,
      hint: null,
    },
  ]
})
</script>

<template>
  <Card data-testid="metrics-card">
    <template #title>
      <span class="text-base font-semibold">{{ t('dashboard.metrics.title') }}</span>
    </template>
    <template #content>
      <p class="text-xs leading-6 text-slate-500">{{ t('dashboard.metrics.body') }}</p>

      <p v-if="storeId === null" class="mt-4 text-sm text-slate-500" data-testid="metrics-no-store">
        {{ t('dashboard.metrics.noStore') }}
      </p>

      <div v-else-if="state.status === 'loading'" class="mt-4 grid gap-3 sm:grid-cols-3" data-testid="metrics-loading">
        <Skeleton v-for="row in 6" :key="row" height="3.5rem" />
      </div>

      <div v-else-if="state.status === 'error' || state.status === 'auth' || state.status === 'blocked'" class="mt-4" data-testid="metrics-error">
        <p class="text-sm text-rose-600">{{ t('dashboard.metrics.failed') }}</p>
        <p v-if="state.failure" class="mt-1 font-mono text-[11px] text-slate-400" dir="ltr">{{ state.failure.message }}</p>
        <Button
          :label="t('data.state.retry')"
          size="small"
          severity="secondary"
          class="mt-2"
          :loading="isFetching"
          data-testid="metrics-retry"
          @click="refresh()"
        />
      </div>

      <dl v-else class="mt-4 grid gap-3 sm:grid-cols-3" data-testid="metrics-grid">
        <div v-for="tile in tiles" :key="tile.key" class="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
          <dt class="text-[11px] font-medium text-slate-500">{{ tile.label }}</dt>
          <dd class="mt-1 font-mono text-xl text-slate-900" dir="ltr" :data-testid="`metric-${tile.key}`">
            {{ tile.value ?? '—' }}
            <span v-if="tile.hint" class="text-xs text-slate-400">({{ tile.hint }})</span>
          </dd>
        </div>
      </dl>

      <p v-if="summary" class="mt-3 text-[11px] text-slate-400" data-testid="metrics-range">
        {{ t('dashboard.metrics.range') }}:
        {{ summary.rangeFrom === null ? t('dashboard.metrics.rangeAll') : `${summary.rangeFrom} — ${summary.rangeTo}` }}
        <span v-if="summary.generatedAt"> · {{ t('dashboard.metrics.generatedAt') }} {{ summary.generatedAt }}</span>
      </p>
    </template>
  </Card>
</template>
