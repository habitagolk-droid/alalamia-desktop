<script setup lang="ts">
import { computed, ref } from 'vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import ToolbarShell from '@/components/data/ToolbarShell.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/composables/useI18n'
import { useOrdersResource, type OrdersReader } from './useOrdersResource'

const props = defineProps<{ reader?: OrdersReader }>()

const { t } = useI18n()
const search = ref('')
const { state, refresh } = useOrdersResource(props.reader)

const dataUnavailable = computed(() => state.value.status === 'blocked' || state.value.status === 'auth')
const toolbarHint = computed(() => {
  if (state.value.status === 'blocked') return t('data.toolbar.searchDisabled')
  if (state.value.status === 'auth') return t('data.toolbar.authRequired')
  return ''
})
const rows = computed<readonly unknown[]>(() =>
  Array.isArray(state.value.data) ? state.value.data : [],
)
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.orders.title')" :description="t('page.orders.description')" />

    <ToolbarShell
      v-model="search"
      :placeholder="t('data.toolbar.search')"
      :disabled="dataUnavailable"
      :hint="toolbarHint"
      @refresh="refresh"
    />

    <ResourceSection
      :status="state.status"
      :failure="state.failure"
      :empty-title="t('empty.title')"
      :empty-description="t('empty.orders')"
      @retry="refresh"
    >
      <div data-testid="orders-ready" class="rounded-2xl border border-slate-200 bg-white px-5 py-6">
        <dl class="flex items-center justify-between gap-3 text-sm">
          <dt class="text-slate-500">{{ t('data.ready.count') }}</dt>
          <dd data-testid="orders-ready-count" class="font-semibold text-slate-900">{{ rows.length }}</dd>
        </dl>
        <p class="mt-2 max-w-2xl text-xs leading-6 text-slate-400">
          {{ t('data.ready.pendingColumns') }}
        </p>
      </div>
    </ResourceSection>
  </div>
</template>
