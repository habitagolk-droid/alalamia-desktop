<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import CampaignSendPolicy from '@/components/operations/CampaignSendPolicy.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toNotificationDetail, toNotificationRow, type NotificationDetail } from '@/modules/shared/models'
import { useListResource } from '@/queries/useListResource'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{
  reader?: (storeId: string) => Promise<unknown>
  detailReader?: (storeId: string, notificationId: string) => Promise<unknown>
}>()

const { t } = useI18n()
const session = useSessionStore()
const modules = ['marketing'] as const
const storeId = computed(() => session.activeStore?.id ?? null)
const key = computed(() => ['notifications', 'list', storeId.value] as const)

const { state, isFetching, refresh } = useListResource(
  key.value,
  () => {
    const store = storeId.value
    if (store === null) return Promise.reject(new Error('no_active_store'))
    return props.reader ? props.reader(store) : domainServices.notifications.list<unknown>(store)
  },
  { enabled: storeId.value !== null },
)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toNotificationRow)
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
  { key: 'subject', labelKey: 'notifications.column.subject' },
  { key: 'channel', labelKey: 'notifications.column.channel' },
  { key: 'status', labelKey: 'notifications.column.status' },
  { key: 'dispatchedAt', labelKey: 'notifications.column.dispatchedAt', ltr: true },
]

const detailOpen = ref(false)
const detail = ref<NotificationDetail | null>(null)
const detailFailure = ref<string | null>(null)

async function openDetail(id: string): Promise<void> {
  if (storeId.value === null) return
  detailOpen.value = true
  detail.value = null
  detailFailure.value = null
  try {
    const body = props.detailReader
      ? await props.detailReader(storeId.value, id)
      : await domainServices.notifications.detail<unknown>(storeId.value, id)
    detail.value = parseDataEnvelope(body, toNotificationDetail)
  } catch (error) {
    detailFailure.value = error instanceof Error ? error.message : 'detail_failed'
  }
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="t('page.marketing.title')"
      :description="t('page.marketing.description')"
    />

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-slate-800">{{ t('notifications.title') }}</h2>
        <Button
          :label="t('data.toolbar.refresh')"
          icon="pi pi-refresh"
          severity="secondary"
          size="small"
          :loading="isFetching"
          :disabled="storeId === null"
          data-testid="notifications-refresh"
          @click="refresh()"
        />
      </div>
      <ResourceSection
        :status="status"
        :failure="state.failure"
        :empty-description="t('empty.marketing')"
        @retry="refresh()"
      >
        <SimpleTable
          :columns="columns"
          :rows="rows"
          test-id="notifications-table"
          action-label-key="common.view"
          @select="openDetail"
        />
      </ResourceSection>
    </section>

    <Dialog
      v-model:visible="detailOpen"
      modal
      :header="t('notifications.detail.title')"
      :style="{ width: '32rem' }"
      data-testid="notification-detail-dialog"
    >
      <p v-if="detailFailure" class="text-sm text-rose-600" data-testid="notification-detail-failed">
        {{ t('data.state.error.body') }}
      </p>
      <template v-else-if="detail !== null">
        <div class="flex items-center justify-between gap-2">
          <p class="text-base font-semibold text-slate-900" data-testid="notification-detail-subject">{{ detail.subject }}</p>
          <Tag :value="detail.status" />
        </div>
        <dl class="mt-3 space-y-1 text-sm text-slate-700">
          <div class="flex justify-between gap-2">
            <dt class="text-slate-500">{{ t('notifications.column.channel') }}</dt>
            <dd class="font-mono" dir="ltr">{{ detail.channel }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-slate-500">{{ t('notifications.column.dispatchedAt') }}</dt>
            <dd class="font-mono text-xs" dir="ltr">{{ detail.dispatchedAt ?? '—' }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-slate-500">{{ t('notifications.detail.deliveries') }}</dt>
            <dd class="font-mono" dir="ltr">{{ detail.deliveriesCount }}</dd>
          </div>
        </dl>
        <section class="mt-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {{ t('notifications.detail.body') }}
          </h3>
          <p class="mt-2 whitespace-pre-wrap text-sm text-slate-700" data-testid="notification-detail-body">
            {{ detail.body ?? '—' }}
          </p>
        </section>

        <p class="mt-4 text-[11px] leading-5 text-slate-400" data-testid="notification-read-unsupported">
          {{ t('notifications.detail.readUnsupported') }}
        </p>
      </template>
    </Dialog>

    <CampaignSendPolicy />
    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
