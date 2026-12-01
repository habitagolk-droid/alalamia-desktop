<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toCustomerDetail, toCustomerRow, type CustomerDetail } from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import {
  createProductionCustomersReader,
  useCustomersResource,
  type CustomerQuery,
  type CustomersReader,
} from './useCustomersResource'

const props = defineProps<{
  reader?: CustomersReader
  detailReader?: (storeId: string, customerId: string) => Promise<unknown>
}>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const search = ref('')
const applied = ref('')
const selectedId = ref<string | null>(null)
const detail = ref<CustomerDetail | null>(null)
const detailFailure = ref<string | null>(null)
const detailLoading = ref(false)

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
      : await domainServices.customers.detail<unknown>(storeId.value, id)
    detail.value = parseDataEnvelope(body, toCustomerDetail)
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
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <SimpleTable
            :columns="columns"
            :rows="rows"
            test-id="customers-table"
            action-label-key="common.view"
            @select="openDetail"
          />
        </div>

        <aside class="rounded-2xl border border-slate-200 bg-white p-4" data-testid="customer-detail">
          <h2 class="text-sm font-semibold text-slate-900">{{ t('customers.detail.title') }}</h2>

          <p v-if="detailLoading" class="mt-3 text-sm text-slate-500" data-testid="customer-detail-loading">
            {{ t('data.loading') }}
          </p>
          <p v-else-if="detailFailure" class="mt-3 text-sm text-rose-600" data-testid="customer-detail-failed">
            {{ t('customers.detail.failed') }}
          </p>
          <p v-else-if="detail === null" class="mt-3 text-sm text-slate-500" data-testid="customer-detail-empty">
            {{ t('customers.detail.empty') }}
          </p>
          <template v-else>
            <div class="mt-3 flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-base font-semibold text-slate-900" data-testid="customer-detail-name">
                  {{ detail.name }}
                </p>
                <p class="truncate font-mono text-[11px] text-slate-400" dir="ltr">{{ detail.id }}</p>
              </div>
              <Tag :value="detail.status" size="small" />
            </div>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('customers.detail.contact') }}
              </h3>
              <dl class="mt-2 space-y-1 text-sm text-slate-700">
                <div class="flex justify-between gap-2">
                  <dt class="text-slate-500">{{ t('customers.column.phone') }}</dt>
                  <dd class="font-mono" dir="ltr">{{ detail.phone ?? '—' }}</dd>
                </div>
                <div class="flex justify-between gap-2">
                  <dt class="text-slate-500">{{ t('customers.column.email') }}</dt>
                  <dd class="truncate font-mono" dir="ltr">{{ detail.email ?? '—' }}</dd>
                </div>
              </dl>
            </section>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('customers.detail.notes') }}
              </h3>
              <p class="mt-2 whitespace-pre-wrap text-sm text-slate-700" data-testid="customer-detail-notes">
                {{ detail.notes ?? t('customers.detail.none') }}
              </p>
            </section>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('customers.detail.consents') }}
              </h3>
              <ul class="mt-2 space-y-1 text-sm text-slate-700" data-testid="customer-detail-consents">
                <li v-for="consent in detail.consents" :key="consent.channel" class="flex justify-between gap-2">
                  <span class="font-mono text-xs" dir="ltr">{{ consent.channel }}</span>
                  <span class="text-xs text-slate-500">{{ consent.status }}</span>
                </li>
                <li v-if="detail.consents.length === 0" class="text-xs text-slate-500">
                  {{ t('customers.detail.none') }}
                </li>
              </ul>
            </section>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('customers.detail.groups') }}
              </h3>
              <div class="mt-2 flex flex-wrap gap-1">
                <Tag v-for="group in detail.groups" :key="group.id" :value="group.name" severity="secondary" />
                <span v-if="detail.groups.length === 0" class="text-xs text-slate-500">{{ t('customers.detail.none') }}</span>
              </div>
            </section>

            <section class="mt-4">
              <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {{ t('customers.detail.conversations') }}
              </h3>
              <ul class="app-scrollbar mt-2 max-h-48 space-y-2 overflow-y-auto" data-testid="customer-detail-conversations">
                <li
                  v-for="conversation in detail.conversations"
                  :key="conversation.id"
                  class="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <span class="font-medium text-slate-700" dir="ltr">{{ conversation.channel }}</span>
                  <span class="mx-1 text-slate-400">·</span>
                  <span class="text-slate-600">{{ conversation.status }}</span>
                  <span class="mx-1 text-slate-400">·</span>
                  <span class="font-mono text-[11px] text-slate-500" dir="ltr">{{ conversation.lastMessageAt ?? '—' }}</span>
                </li>
                <li v-if="detail.conversations.length === 0" class="text-xs text-slate-500">
                  {{ t('customers.detail.none') }}
                </li>
              </ul>
            </section>

            <p class="mt-4 text-[11px] leading-5 text-slate-400" data-testid="customer-orders-unsupported">
              {{ t('customers.detail.ordersUnsupported') }}
            </p>
          </template>
        </aside>
      </div>
    </ResourceSection>
  </div>
</template>
