<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toMemberRow, type MemberRow } from '@/modules/shared/models'
import { useListResource } from '@/queries/useListResource'
import { useSessionStore } from '@/stores/session'

const props = defineProps<{ reader?: (storeId: string) => Promise<unknown> }>()

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const key = computed(() => ['members', 'list', storeId.value] as const)

const { state, isFetching, refresh } = useListResource(
  key.value,
  () => {
    const store = storeId.value
    if (store === null) return Promise.reject(new Error('no_active_store'))
    const reader = props.reader ?? ((id: string) => domainServices.directory.members<unknown>(id))
    return reader(store)
  },
  { enabled: storeId.value !== null },
)

const members = computed<readonly MemberRow[]>(() => {
  if (!state.value.data) return []
  try {
    return parseListEnvelope(state.value.data, toMemberRow).items
  } catch {
    return []
  }
})
const rows = computed<readonly Record<string, unknown>[]>(() =>
  members.value.map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email ?? '—',
    roles: member.roles.length > 0 ? member.roles.join('، ') : '—',
  })),
)
const status = computed(() => {
  if (storeId.value === null) return 'auth'
  return state.value.status === 'ready' && rows.value.length === 0 ? 'empty' : state.value.status
})
const columns: readonly TableColumn[] = [
  { key: 'name', labelKey: 'team.column.name' },
  { key: 'email', labelKey: 'team.column.email', ltr: true },
  { key: 'roles', labelKey: 'team.column.roles' },
]
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.team.title')" :description="t('page.team.description')" />

    <div class="flex flex-wrap items-center gap-2">
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="isFetching"
        :disabled="storeId === null"
        data-testid="team-refresh"
        @click="refresh()"
      />
      <span class="text-xs text-slate-500" data-testid="team-count">{{ rows.length }}</span>
    </div>

    <ResourceSection
      :status="status"
      :failure="state.failure"
      :empty-description="t('team.empty')"
      @retry="refresh()"
    >
      <SimpleTable :columns="columns" :rows="rows" test-id="team-table" />
    </ResourceSection>

    <p class="max-w-3xl text-xs leading-6 text-slate-500" data-testid="team-permissions-note">
      {{ t('team.permissions.note') }}
    </p>
  </div>
</template>
