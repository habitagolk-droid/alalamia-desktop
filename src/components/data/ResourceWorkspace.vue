<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/composables/useI18n'
import type { ResourceFailure, ResourceStatus } from '@/resources/types'
import ResourceSection from './ResourceSection.vue'
import ToolbarShell from './ToolbarShell.vue'

const props = defineProps<{
  title: string
  description: string
  status: ResourceStatus
  failure: ResourceFailure | null
  data: unknown
  emptyDescription: string
  busy?: boolean
  /** Search stays off until a documented query contract exists; a no-op field is worse than none. */
  searchEnabled?: boolean
}>()

const emit = defineEmits<{ refresh: [] }>()
const { t } = useI18n()
const search = ref('')

const searchEnabled = computed(() => props.searchEnabled === true)
const dataUnavailable = computed(
  () => props.status === 'blocked' || props.status === 'auth' || !searchEnabled.value,
)
const toolbarHint = computed(() => {
  if (props.status === 'blocked') return t('data.toolbar.searchDisabled')
  if (props.status === 'auth') return t('data.toolbar.authRequired')
  if (!searchEnabled.value) return t('data.toolbar.searchPendingContract')
  return ''
})
const rows = computed<readonly unknown[]>(() => (Array.isArray(props.data) ? props.data : []))
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="title" :description="description" />

    <ToolbarShell
      v-model="search"
      :placeholder="t('data.toolbar.search')"
      :disabled="dataUnavailable"
      :busy="busy ?? false"
      :hint="toolbarHint"
      @refresh="emit('refresh')"
    />

    <ResourceSection
      :status="status"
      :failure="failure"
      :empty-description="emptyDescription"
      @retry="emit('refresh')"
    >
      <div data-testid="resource-ready" class="rounded-2xl border border-slate-200 bg-white px-5 py-6">
        <dl class="flex items-center justify-between gap-3 text-sm">
          <dt class="text-slate-500">{{ t('data.ready.count') }}</dt>
          <dd data-testid="resource-ready-count" class="font-semibold text-slate-900">{{ rows.length }}</dd>
        </dl>
        <p class="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
          {{ t('data.ready.pendingColumns') }}
        </p>
      </div>
    </ResourceSection>
  </div>
</template>
