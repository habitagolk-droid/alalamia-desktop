<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toCustomerRow } from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import {
  createProductionCustomersReader,
  useCustomersResource,
  type CustomerQuery,
  type CustomersReader,
} from './useCustomersResource'

const props = defineProps<{ reader?: CustomersReader }>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const search = ref('')
const applied = ref('')

const productionReader = createProductionCustomersReader()
const { state, refresh } = useCustomersResource(
  storeId,
  () => ({ search: applied.value || undefined }) as CustomerQuery,
  () => props.reader ?? productionReader,
)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toCustomerRow)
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
  { key: 'name', labelKey: 'customers.column.name' },
  { key: 'phone', labelKey: 'customers.column.phone', ltr: true },
  { key: 'email', labelKey: 'customers.column.email', ltr: true },
  { key: 'status', labelKey: 'customers.column.status' },
]

function applySearch(): void {
  applied.value = search.value.trim()
  refresh()
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.customers.title')" :description="t('page.customers.description')" />

    <div class="flex flex-wrap items-center gap-2">
      <InputText
        v-model="search"
        :placeholder="t('data.toolbar.search')"
        data-testid="customers-search"
        class="w-64"
        :disabled="storeId === null"
        @keyup.enter="applySearch()"
      />
      <Button
        :label="t('data.toolbar.search')"
        icon="pi pi-search"
        severity="secondary"
        data-testid="customers-search-action"
        :disabled="storeId === null"
        @click="applySearch()"
      />
      <span class="text-xs text-slate-500" data-testid="customers-count">{{ rows.length }} / {{ list?.meta.total ?? 0 }}</span>
    </div>

    <ResourceSection
      :status="status"
      :failure="state.failure"
      :empty-description="t('empty.customers')"
      @retry="refresh()"
    >
      <SimpleTable :columns="columns" :rows="rows" test-id="customers-table" />
    </ResourceSection>
  </div>
</template>
