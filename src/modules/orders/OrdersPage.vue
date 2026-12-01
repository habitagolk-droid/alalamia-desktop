<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toOrderDetail, toOrderRow, type OrderDetail } from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import { createProductionOrdersReader, useOrdersResource, type OrdersReader } from './useOrdersResource'

const props = defineProps<{
  reader?: OrdersReader
  detailReader?: (storeId: string, orderId: string) => Promise<unknown>
}>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const productionReader = createProductionOrdersReader()

const statusFilter = ref('')
const search = ref('')
const applied = ref('')
const selectedId = ref<string | null>(null)
const detail = ref<OrderDetail | null>(null)
const detailFailure = ref<string | null>(null)
const detailLoading = ref(false)

const { state, isFetching, refresh } = useOrdersResource(
  storeId,
  () => ({
    ...(statusFilter.value ? { status: statusFilter.value } : {}),
    ...(applied.value ? { search: applied.value } : {}),
  }),
  () => props.reader ?? productionReader,
)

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
const statuses = ['', 'pending', 'confirmed', 'fulfilled', 'cancelled']

function applyFilters(): void {
  applied.value = search.value.trim()
  selectedId.value = null
  detail.value = null
  refresh()
}

async function openDetail(id: string): Promise<void> {
  if (storeId.value === null) return
  selectedId.value = id
  detailLoading.value = true
  detailFailure.value = null
  try {
    const body = props.detailReader
      ? await props.detailReader(storeId.value, id)
      : await domainServices.orders.detail<unknown>(storeId.value, id)
    detail.value = parseDataEnvelope(body, toOrderDetail)
  } catch (error) {
    detail.value = null
    detailFailure.value = error instanceof Error ? error.message : 'detail_failed'
  } finally {
    detailLoading.value = false
  }
}

watch(storeId, () => {
  selectedId.value = null
  detail.value = null
  detailFailure.value = null
})
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.orders.title')" :description="t('page.orders.description')" />

    <div class="flex flex-wrap items-center gap-2">
      <InputText
        v-model="search"
        :placeholder="t('data.toolbar.search')"
        data-testid="orders-search"
        class="w-52"
        :disabled="storeId === null"
        @keyup.enter="applyFilters()"
      />
      <Select
        v-model="statusFilter"
        :options="statuses"
        data-testid="orders-status"
        class="w-40"
        :disabled="storeId === null"
        @change="applyFilters()"
      />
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
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <SimpleTable
          :columns="columns"
          :rows="rows"
          test-id="orders-table"
          action-label-key="common.view"
          @select="openDetail"
        />

        <aside class="rounded-2xl border border-slate-200 bg-white p-4" data-testid="order-detail">
          <h2 class="text-sm font-semibold text-slate-900">{{ t('orders.detail.title') }}</h2>

          <p v-if="detailLoading" class="mt-3 text-sm text-slate-500" data-testid="order-detail-loading">
            {{ t('data.loading') }}
          </p>
          <p v-else-if="detailFailure" class="mt-3 text-sm text-rose-600" data-testid="order-detail-failed">
            {{ t('orders.detail.failed') }}
          </p>
          <p v-else-if="detail === null" class="mt-3 text-sm text-slate-500" data-testid="order-detail-empty">
            {{ t('orders.detail.empty') }}
          </p>
          <template v-else>
            <div class="mt-3 flex items-center justify-between gap-2">
              <p class="font-mono text-sm font-semibold text-slate-900" dir="ltr" data-testid="order-detail-number">
                {{ detail.number }}
              </p>
              <Tag :value="detail.status" />
            </div>

            <dl class="mt-3 space-y-1 text-sm text-slate-700">
              <div class="flex justify-between gap-2">
                <dt class="text-slate-500">{{ t('orders.column.total') }}</dt>
                <dd class="font-mono" dir="ltr">{{ detail.total }} {{ detail.currency }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="text-slate-500">{{ t('orders.column.placedAt') }}</dt>
                <dd class="font-mono text-xs" dir="ltr">{{ detail.placedAt ?? '—' }}</dd>
              </div>
              <div class="flex justify-between gap-2">
                <dt class="text-slate-500">{{ t('orders.detail.customer') }}</dt>
                <dd class="truncate font-mono text-[11px]" dir="ltr">{{ detail.customerId ?? '—' }}</dd>
              </div>
            </dl>

            <p v-if="detail.notes" class="mt-3 whitespace-pre-wrap text-xs text-slate-600">{{ detail.notes }}</p>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('orders.detail.items') }}
              </h3>
              <ul class="app-scrollbar mt-2 max-h-64 space-y-2 overflow-y-auto" data-testid="order-detail-items">
                <li
                  v-for="item in detail.items"
                  :key="item.id"
                  class="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <p class="font-medium text-slate-800">{{ item.name }}</p>
                  <p class="mt-1 flex justify-between text-slate-500">
                    <span dir="ltr">{{ item.quantity }} × {{ item.unitPrice }}</span>
                    <span class="font-mono" dir="ltr">{{ item.lineTotal }}</span>
                  </p>
                </li>
                <li v-if="detail.items.length === 0" class="text-xs text-slate-500">{{ t('customers.detail.none') }}</li>
              </ul>
            </section>
          </template>
        </aside>
      </div>
    </ResourceSection>
  </div>
</template>
