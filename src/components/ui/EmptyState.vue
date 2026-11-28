<script setup lang="ts">
defineProps<{
  icon: string
  title: string
  description: string
}>()
</script>

<template>
  <div
    data-testid="empty-state"
    class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"
  >
    <span class="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-50 text-slate-400" aria-hidden="true">
      <i :class="icon" class="text-2xl" />
    </span>
    <h2 data-testid="empty-state-title" class="text-base font-semibold text-slate-800">{{ title }}</h2>
    <p data-testid="empty-state-body" class="mt-1 max-w-lg text-sm leading-6 text-slate-500">
      {{ description }}
    </p>
  </div>
</template>
