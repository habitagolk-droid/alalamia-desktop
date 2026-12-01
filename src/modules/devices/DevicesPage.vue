<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toDeviceDetail, toDeviceRow, type DeviceDetail } from '@/modules/shared/models'
import { useListResource } from '@/queries/useListResource'

const props = defineProps<{
  reader?: () => Promise<unknown>
  detailReader?: (deviceId: string) => Promise<unknown>
  transitioner?: (deviceId: string, status: string, reason: string) => Promise<unknown>
}>()

const { t } = useI18n()

const { state, isFetching, refresh } = useListResource(['devices', 'list'], () =>
  props.reader ? props.reader() : domainServices.platform.listDevices<unknown>(),
)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toDeviceRow)
  } catch {
    return null
  }
})
const rows = computed(() => (list.value?.items ?? []) as unknown as Record<string, unknown>[])
const status = computed(() =>
  state.value.status === 'ready' && rows.value.length === 0 ? 'empty' : state.value.status,
)

const columns: readonly TableColumn[] = [
  { key: 'displayName', labelKey: 'devices.column.name' },
  { key: 'status', labelKey: 'devices.column.status' },
  { key: 'applications', labelKey: 'devices.column.applications' },
  { key: 'createdAt', labelKey: 'devices.column.createdAt', ltr: true },
]

const detailOpen = ref(false)
const detailId = ref<string | null>(null)
const detail = ref<DeviceDetail | null>(null)
const detailFailure = ref<string | null>(null)
const transitionFailure = ref<string | null>(null)
const pendingStatus = ref<string | null>(null)
const reason = ref('')
const busy = ref(false)

const transitions = computed(() =>
  ['active', 'suspend', 'revoke', 'security_revoke', 'decommission'].map((value) => ({
    label: t(`devices.state.${value}` as 'devices.state.active'),
    value,
  })),
)

async function openDetail(id: string): Promise<void> {
  detailOpen.value = true
  detailId.value = id
  detail.value = null
  detailFailure.value = null
  transitionFailure.value = null
  pendingStatus.value = null
  reason.value = ''
  try {
    const body = props.detailReader
      ? await props.detailReader(id)
      : await domainServices.platform.device<unknown>(id)
    detail.value = parseDataEnvelope(body, toDeviceDetail)
  } catch (error) {
    detailFailure.value = error instanceof Error ? error.message : 'detail_failed'
  }
}

async function applyTransition(): Promise<void> {
  const target = detail.value
  if (target === null) return
  transitionFailure.value = null
  if (reason.value.trim().length < 3) {
    transitionFailure.value = t('devices.transition.reasonRequired')
    return
  }
  if (pendingStatus.value === null) {
    transitionFailure.value = t('devices.transition.targetRequired')
    return
  }
  busy.value = true
  try {
    if (props.transitioner) {
      await props.transitioner(target.id, pendingStatus.value, reason.value.trim())
    } else {
      await domainServices.platform.transitionDevice(target.id, pendingStatus.value, reason.value.trim())
    }
    await openDetail(target.id)
    await refresh()
  } catch (error) {
    transitionFailure.value = error instanceof Error ? error.message : 'transition_failed'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.devices.title')" :description="t('page.devices.description')" />

    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-slate-800">{{ t('devices.title') }}</h2>
        <Button
          :label="t('data.toolbar.refresh')"
          icon="pi pi-refresh"
          severity="secondary"
          size="small"
          :loading="isFetching"
          data-testid="devices-refresh"
          @click="refresh()"
        />
      </div>
      <ResourceSection
        :status="status"
        :failure="state.failure"
        :empty-description="t('empty.devices')"
        @retry="refresh()"
      >
        <SimpleTable
          :columns="columns"
          :rows="rows"
          test-id="devices-table"
          action-label-key="common.view"
          @select="openDetail"
        />
      </ResourceSection>
    </section>

    <Dialog
      v-model:visible="detailOpen"
      modal
      :header="t('devices.detail.title')"
      :style="{ width: '36rem' }"
    >
      <div v-if="detailFailure !== null" class="space-y-2" data-testid="device-detail-failure">
        <p class="text-sm text-rose-600">{{ detailFailure }}</p>
        <Button
          :label="t('common.retry')"
          size="small"
          severity="secondary"
          :disabled="detailId === null"
          @click="detailId !== null && openDetail(detailId)"
        />
      </div>

      <div v-else-if="detail === null" class="text-sm text-slate-500" data-testid="device-detail-loading">
        {{ t('common.loading') }}
      </div>

      <div v-else class="space-y-3" data-testid="device-detail-body">
        <dl class="grid grid-cols-2 gap-2 text-sm">
          <dt class="text-slate-500">{{ t('devices.column.name') }}</dt>
          <dd class="font-medium text-slate-800">{{ detail.displayName }}</dd>
          <dt class="text-slate-500">{{ t('devices.column.status') }}</dt>
          <dd>
            <Tag :value="t(`devices.state.${detail.status}` as 'devices.state.active')" severity="info" />
          </dd>
          <dt class="text-slate-500">{{ t('devices.column.tenant') }}</dt>
          <dd class="font-mono text-xs" dir="ltr">{{ detail.tenantId }}</dd>
        </dl>

        <div>
          <h3 class="mb-1 text-sm font-semibold text-slate-800">{{ t('devices.detail.applications') }}</h3>
          <ul class="space-y-1 text-sm" data-testid="device-applications">
            <li v-for="application in detail.applications" :key="application.key" class="text-slate-700">
              <span dir="ltr" class="font-mono text-xs">{{ application.key }}</span>
              — {{ application.platform }}/{{ application.architecture }} ({{ application.status }})
            </li>
            <li v-if="detail.applications.length === 0" class="text-slate-500">
              {{ t('devices.detail.noApplications') }}
            </li>
          </ul>
        </div>

        <div>
          <h3 class="mb-1 text-sm font-semibold text-slate-800">{{ t('devices.detail.authorizations') }}</h3>
          <ul class="space-y-1 text-sm" data-testid="device-authorizations">
            <li v-for="authorization in detail.authorizations" :key="authorization.id" class="text-slate-700">
              <span dir="ltr" class="font-mono text-xs">{{ authorization.id }}</span>
              — {{ authorization.status }}
            </li>
            <li v-if="detail.authorizations.length === 0" class="text-slate-500">
              {{ t('devices.detail.noAuthorizations') }}
            </li>
          </ul>
        </div>

        <div class="space-y-2 rounded-xl border border-slate-200 p-3" data-testid="device-transition">
          <h3 class="text-sm font-semibold text-slate-800">{{ t('devices.transition.title') }}</h3>
          <Select
            v-model="pendingStatus"
            :options="transitions"
            option-label="label"
            option-value="value"
            :placeholder="t('devices.transition.target')"
            data-testid="device-transition-target"
            class="w-full"
          />
          <InputText
            v-model="reason"
            :placeholder="t('devices.transition.reason')"
            data-testid="device-transition-reason"
            class="w-full"
          />
          <p v-if="transitionFailure !== null" class="text-sm text-rose-600" data-testid="device-transition-failure">
            {{ transitionFailure }}
          </p>
          <Button
            :label="t('devices.transition.apply')"
            icon="pi pi-check"
            size="small"
            :loading="busy"
            data-testid="device-transition-apply"
            @click="applyTransition()"
          />
        </div>
      </div>
    </Dialog>
  </div>
</template>
