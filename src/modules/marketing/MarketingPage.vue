<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import CampaignSendPolicy from '@/components/operations/CampaignSendPolicy.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toNotificationRow } from '@/modules/shared/models'
import { useListResource } from '@/queries/useListResource'
import { useSessionStore } from '@/stores/session'

const { t } = useI18n()
const session = useSessionStore()
const modules = ['marketing'] as const
const storeId = computed(() => session.activeStore?.id ?? null)
const key = computed(() => ['notifications', 'list', storeId.value] as const)

const { state, isFetching, refresh } = useListResource(
  key.value,
  (signal) => {
    const store = storeId.value
    if (store === null) return Promise.reject(new Error('no_active_store'))
    return domainServices.notifications.list<unknown>(store, signal ? { signal } : {})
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
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="t('page.marketing.title')"
      :description="t('page.marketing.description')"
    />
    <ModulePlaceholder icon="pi pi-megaphone" empty-body-key="empty.marketing" />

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
        <SimpleTable :columns="columns" :rows="rows" test-id="notifications-table" />
      </ResourceSection>
    </section>

    <CampaignSendPolicy />
    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
