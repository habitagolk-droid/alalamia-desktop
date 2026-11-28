<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '@/composables/useI18n'

const props = withDefaults(
  defineProps<{ page: number; pageCount: number; disabled?: boolean }>(),
  { disabled: false },
)

const emit = defineEmits<{ 'update:page': [number] }>()
const { t } = useI18n()

const canPrevious = computed(() => !props.disabled && props.page > 1)
const canNext = computed(() => !props.disabled && props.page < props.pageCount)

function go(page: number): void {
  if (props.disabled) return
  const next = Math.min(Math.max(1, page), Math.max(1, props.pageCount))
  if (next !== props.page) emit('update:page', next)
}
</script>

<template>
  <nav class="flex items-center gap-3" :aria-label="t('data.pagination.label')">
    <button
      type="button"
      data-testid="pagination-prev"
      class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 disabled:cursor-not-allowed disabled:text-slate-300"
      :disabled="!canPrevious"
      @click="go(page - 1)"
    >
      {{ t('data.pagination.previous') }}
    </button>
    <span data-testid="pagination-summary" class="font-mono text-xs text-slate-500" dir="ltr">
      {{ page }} / {{ Math.max(1, pageCount) }}
    </span>
    <button
      type="button"
      data-testid="pagination-next"
      class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 disabled:cursor-not-allowed disabled:text-slate-300"
      :disabled="!canNext"
      @click="go(page + 1)"
    >
      {{ t('data.pagination.next') }}
    </button>
  </nav>
</template>
