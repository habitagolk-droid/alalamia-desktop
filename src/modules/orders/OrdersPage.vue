<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toOrderRow } from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import { createProductionOrdersReader, useOrdersResource, type OrdersReader } from './useOrdersResource'

const props = defineProps<{ reader?: OrdersReader }>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const productionReader = createProductionOrdersReader()
const { state, isFetching, refresh } = useOrdersResource(storeId, () => ({}), () => props.reader ?? productionReader)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toOrderRow)
  } catch {
    return null
  }
})
const rows = computed(() => (list.value?.items ?? []) as unknown as Record<string, unknown>[])
const status = computed(() => {
  if (storeId.value === null) return 'auth'
  return state.value.status === 'ready' && rows.value.length === 0 ? 'empty' : state.value.status
})
const columns: readonly TableColumn[] = [
  { key: 'number', labelKey: 'orders.column.number', ltr: true },
  { key: 'status', labelKey: 'orders.column.status' },
  { key: 'total', labelKey: 'orders.column.total', ltr: true },
  { key: 'currency', labelKey: 'orders.column.currency', ltr: true },
  { key: 'placedAt', labelKey: 'orders.column.placedAt', ltr: true },
]
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.orders.title')" :description="t('page.orders.description')" />
    <div class="flex items-center gap-2">
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="isFetching"
        :disabled="storeId === null"
        data-testid="orders-refresh"
        @click="refresh()"
      />
      <span class="text-xs text-slate-500" data-testid="orders-count">{{ rows.length }} / {{ list?.meta.total ?? 0 }}</span>
    </div>
    <ResourceSection
      :status="status"
      :failure="state.failure"
      :empty-description="t('empty.orders')"
      @retry="refresh()"
    >
      <SimpleTable :columns="columns" :rows="rows" test-id="orders-table" />
    </ResourceSection>
  </div>
</template>
