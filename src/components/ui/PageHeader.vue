<script setup lang="ts">
import { useI18n } from '@/composables/useI18n'

defineProps<{
  title: string
  description: string
}>()

const { t } = useI18n()
</script>

<template>
  <header class="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <p class="text-xs font-semibold text-brand-600">{{ t('app.name') }}</p>
      <h1 data-testid="page-title" class="mt-1 text-2xl font-bold tracking-tight text-slate-900">
        {{ title }}
      </h1>
      <p class="mt-1 max-w-2xl text-sm text-slate-500">{{ description }}</p>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
