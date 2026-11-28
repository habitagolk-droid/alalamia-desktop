<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from '@/composables/useI18n'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder: string
    disabled?: boolean
    busy?: boolean
    hint?: string
  }>(),
  { disabled: false, busy: false, hint: '' },
)

const emit = defineEmits<{ 'update:modelValue': [string]; refresh: [] }>()
const { t } = useI18n()
const hintId = useId()
const describedBy = computed(() => (props.hint ? hintId : undefined))
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-2">
      <label class="relative flex-1">
        <span class="sr-only">{{ placeholder }}</span>
        <input
          data-testid="toolbar-search"
          type="search"
          :value="modelValue"
          :placeholder="placeholder"
          :disabled="disabled"
          :aria-describedby="describedBy"
          class="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 focus:border-emerald-400"
          @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <button
        type="button"
        data-testid="toolbar-refresh"
        class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
        :disabled="busy"
        :aria-busy="busy"
        @click="emit('refresh')"
      >
        {{ t('data.toolbar.refresh') }}
      </button>
      <slot name="actions" />
    </div>
    <p v-if="hint" :id="hintId" data-testid="toolbar-hint" class="text-xs text-amber-700">{{ hint }}</p>
  </div>
</template>
