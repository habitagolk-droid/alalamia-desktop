<script setup lang="ts">
import { computed } from 'vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useI18n } from '@/composables/useI18n'
import type { MessageKey } from '@/locales'
import type { ResourceFailure, ResourceStatus } from '@/resources/types'

const props = withDefaults(
  defineProps<{
    status: ResourceStatus
    failure?: ResourceFailure | null
    emptyTitle?: string
    emptyDescription?: string
    emptyIcon?: string
    /** Overrides for the blocked card, so a known state can be named instead of described generically. */
    blockedTitleKey?: MessageKey
    blockedBodyKey?: MessageKey
  }>(),
  {
    failure: null,
    blockedTitleKey: 'data.state.blocked.title',
    blockedBodyKey: 'data.state.blocked.body',
  },
)

const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()

const canRetry = computed(() => props.failure?.retryable === true)
const emptyIconName = computed(() => props.emptyIcon ?? 'pi pi-inbox')
const emptyTitleText = computed(() => props.emptyTitle ?? t('empty.title'))
const emptyDescriptionText = computed(() => props.emptyDescription ?? '')
const failureDetail = computed(() => props.failure?.message ?? '')
</script>

<template>
  <div>
    <div
      v-if="status === 'loading'"
      data-testid="resource-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
      class="space-y-3"
    >
      <div v-for="row in 3" :key="row" class="h-4 animate-pulse rounded bg-slate-100" />
      <p class="text-xs text-slate-400">{{ t('data.loading') }}</p>
    </div>

    <div
      v-else-if="status === 'blocked'"
      data-testid="resource-blocked"
      role="status"
      aria-live="polite"
      class="rounded-2xl border border-amber-200 bg-amber-50/60 px-5 py-6"
    >
      <h2 class="text-sm font-semibold text-amber-800">{{ t(props.blockedTitleKey) }}</h2>
      <p class="mt-1 max-w-2xl text-xs leading-6 text-amber-700">{{ t(props.blockedBodyKey) }}</p>
    </div>

    <div
      v-else-if="status === 'auth'"
      data-testid="resource-auth"
      role="status"
      aria-live="polite"
      class="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6"
    >
      <h2 class="text-sm font-semibold text-slate-800">{{ t('data.state.auth.title') }}</h2>
      <p class="mt-1 max-w-2xl text-xs leading-6 text-slate-500">{{ t('data.state.auth.body') }}</p>
    </div>

    <div
      v-else-if="status === 'error'"
      data-testid="resource-error"
      role="alert"
      aria-live="assertive"
      class="rounded-2xl border border-rose-200 bg-rose-50/60 px-5 py-6"
    >
      <h2 class="text-sm font-semibold text-rose-800">{{ t('data.state.error.title') }}</h2>
      <p class="mt-1 max-w-2xl text-xs leading-6 text-rose-700">{{ t('data.state.error.body') }}</p>
      <p v-if="failureDetail" data-testid="resource-error-detail" class="mt-2 font-mono text-[11px] text-rose-500" dir="ltr">
        {{ failureDetail }}
      </p>
      <button
        v-if="canRetry"
        type="button"
        data-testid="resource-retry"
        class="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
        @click="emit('retry')"
      >
        {{ t('data.state.retry') }}
      </button>
    </div>

    <EmptyState
      v-else-if="status === 'empty'"
      :icon="emptyIconName"
      :title="emptyTitleText"
      :description="emptyDescriptionText"
    />

    <slot v-else />
  </div>
</template>
