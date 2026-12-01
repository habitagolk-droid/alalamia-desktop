<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import SimpleTable, { type TableColumn } from '@/components/data/SimpleTable.vue'
import { domainServices } from '@/api'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { toAuditRow } from '@/modules/shared/models'
import { useListResource } from '@/queries/useListResource'
import type { AuditQuery } from '@/services/platform'

const props = defineProps<{
  reader?: (query: AuditQuery) => Promise<unknown>
}>()

const { t } = useI18n()

const action = ref('')
const outcome = ref<string | null>(null)
const applied = ref<AuditQuery>({})

const outcomes = computed(() =>
  ['success', 'failure', 'denied'].map((value) => ({
    label: t(`audit.outcome.${value}` as 'audit.outcome.success'),
    value,
  })),
)

const { state, isFetching, refresh } = useListResource(['audit', 'list', applied], () =>
  props.reader ? props.reader(applied.value) : domainServices.platform.listAuditEvents<unknown>(applied.value),
)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toAuditRow)
  } catch {
    return null
  }
})
const rows = computed(() => (list.value?.items ?? []) as unknown as Record<string, unknown>[])
const status = computed(() =>
  state.value.status === 'ready' && rows.value.length === 0 ? 'empty' : state.value.status,
)

const columns: readonly TableColumn[] = [
  { key: 'sequence', labelKey: 'audit.column.sequence', ltr: true },
  { key: 'action', labelKey: 'audit.column.action' },
  { key: 'outcome', labelKey: 'audit.column.outcome' },
  { key: 'actor', labelKey: 'audit.column.actor' },
  { key: 'scope', labelKey: 'audit.column.scope' },
  { key: 'createdAt', labelKey: 'audit.column.createdAt', ltr: true },
]

/**
 * Filters are applied explicitly: typing in the action box must not fire one request per
 * keystroke, and the query key must change only when the operator commits a filter.
 */
function applyFilters(): void {
  applied.value = {
    ...(action.value.trim().length > 0 ? { action: action.value.trim() } : {}),
    ...(outcome.value === null ? {} : { outcome: outcome.value }),
  }
  void refresh()
}

function resetFilters(): void {
  action.value = ''
  outcome.value = null
  applied.value = {}
  void refresh()
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.audit.title')" :description="t('page.audit.description')" />

    <section class="space-y-2">
      <div class="flex flex-wrap items-center gap-2">
        <InputText
          v-model="action"
          :placeholder="t('audit.filter.action')"
          data-testid="audit-filter-action"
          class="w-56"
        />
        <Select
          v-model="outcome"
          :options="outcomes"
          option-label="label"
          option-value="value"
          :placeholder="t('audit.filter.outcome')"
          show-clear
          data-testid="audit-filter-outcome"
          class="w-40"
        />
        <Button
          :label="t('audit.filter.apply')"
          icon="pi pi-filter"
          size="small"
          data-testid="audit-filter-apply"
          @click="applyFilters()"
        />
        <Button
          :label="t('audit.filter.reset')"
          severity="secondary"
          size="small"
          data-testid="audit-filter-reset"
          @click="resetFilters()"
        />
        <Button
          :label="t('data.toolbar.refresh')"
          icon="pi pi-refresh"
          severity="secondary"
          size="small"
          :loading="isFetching"
          data-testid="audit-refresh"
          @click="refresh()"
        />
      </div>

      <ResourceSection
        :status="status"
        :failure="state.failure"
        :empty-description="t('empty.audit')"
        @retry="refresh()"
      >
        <SimpleTable :columns="columns" :rows="rows" test-id="audit-table" />
      </ResourceSection>
    </section>
  </div>
</template>
