<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toProductRow } from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import { createProductionProductsReader, useProductsResource, type ProductsReader } from './useProductsResource'

const props = defineProps<{ reader?: ProductsReader }>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const productionReader = createProductionProductsReader()
const { state, isFetching, refresh } = useProductsResource(storeId, () => props.reader ?? productionReader)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toProductRow)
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
  { key: 'sku', labelKey: 'products.column.sku', ltr: true },
  { key: 'name', labelKey: 'products.column.name' },
  { key: 'price', labelKey: 'products.column.price', ltr: true },
  { key: 'status', labelKey: 'products.column.status' },
]
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.products.title')" :description="t('page.products.description')" />
    <div class="flex items-center gap-2">
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="isFetching"
        :disabled="storeId === null"
        data-testid="products-refresh"
        @click="refresh()"
      />
      <span class="text-xs text-slate-500" data-testid="products-count">{{ rows.length }} / {{ list?.meta.total ?? 0 }}</span>
    </div>
    <p class="text-xs text-slate-500">{{ t('products.integrationNote') }}</p>
    <ResourceSection
      :status="status"
      :failure="state.failure"
      :empty-description="t('empty.products')"
      @retry="refresh()"
    >
      <SimpleTable :columns="columns" :rows="rows" test-id="products-table" />
    </ResourceSection>
  </div>
</template>
