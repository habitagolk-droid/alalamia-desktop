<script setup lang="ts">
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { useI18n } from '@/composables/useI18n'
import type { MessageKey } from '@/locales'

export interface TableColumn {
  key: string
  labelKey: MessageKey
  ltr?: boolean
}

const props = defineProps<{
  columns: readonly TableColumn[]
  rows: readonly Record<string, unknown>[]
  testId?: string
  /** Adds a trailing action column that emits `select` with the row id (needed for detail panes). */
  actionLabelKey?: MessageKey
}>()

const emit = defineEmits<{ select: [id: string] }>()
const { t } = useI18n()

function select(row: Record<string, unknown>): void {
  const id = row.id
  if (typeof id === 'string' && id.length > 0) emit('select', id)
}
</script>

<template>
  <DataTable
    :value="rows as unknown[]"
    :data-testid="testId ?? 'simple-table'"
    data-key="id"
    size="small"
    scrollable
    :row-hover="props.actionLabelKey !== undefined"
    class="rounded-2xl border border-slate-200"
  >
    <Column v-for="column in columns" :key="column.key" :field="column.key">
      <template #header>{{ t(column.labelKey) }}</template>
      <template #body="{ data }">
        <span :dir="column.ltr ? 'ltr' : undefined">{{ data[column.key] ?? '—' }}</span>
      </template>
    </Column>
    <Column v-if="props.actionLabelKey !== undefined" :header="t('common.actions')">
      <template #body="{ data }">
        <Button
          :label="t(props.actionLabelKey)"
          icon="pi pi-angle-left"
          icon-pos="right"
          size="small"
          text
          :data-testid="`row-open-${String(data.id)}`"
          @click="select(data as Record<string, unknown>)"
        />
      </template>
    </Column>
  </DataTable>
</template>
