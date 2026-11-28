<script setup lang="ts">
import Tag from 'primevue/tag'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useI18n } from '@/composables/useI18n'
import type { MessageKey } from '@/locales'

defineProps<{
  icon: string
  emptyBodyKey: MessageKey
}>()

const { t } = useI18n()
</script>

<template>
  <section class="space-y-4">
    <div
      data-testid="module-status"
      class="flex flex-wrap items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"
    >
      <i class="pi pi-info-circle mt-0.5 text-amber-600" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-amber-900">{{ t('status.placeholder') }}</p>
        <p class="mt-0.5 text-xs leading-5 text-amber-800">{{ t('status.placeholderBody') }}</p>
      </div>
      <Tag :value="t('status.planned')" severity="warn" />
    </div>

    <EmptyState
      :icon="icon"
      :title="t('empty.title')"
      :description="t(emptyBodyKey)"
    />
  </section>
</template>
