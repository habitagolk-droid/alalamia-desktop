<script setup lang="ts">
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { useI18n } from '@/composables/useI18n'
import type { MessageKey } from '@/locales'

export interface TableColumn {
  key: string
  labelKey: MessageKey
  ltr?: boolean
}

defineProps<{
  columns: readonly TableColumn[]
  rows: readonly Record<string, unknown>[]
  testId?: string
}>()

const { t } = useI18n()
</script>

<template>
  <DataTable
    :value="rows as unknown[]"
    :data-testid="testId ?? 'simple-table'"
    data-key="id"
    size="small"
    scrollable
    class="rounded-2xl border border-slate-200"
  >
    <Column v-for="column in columns" :key="column.key" :field="column.key">
      <template #header>{{ t(column.labelKey) }}</template>
      <template #body="{ data }">
        <span :dir="column.ltr ? 'ltr' : undefined">{{ data[column.key] ?? '—' }}</span>
      </template>
    </Column>
  </DataTable>
</template>
