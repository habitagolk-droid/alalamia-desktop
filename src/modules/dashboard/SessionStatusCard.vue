<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import type { AuthStatus } from '@/auth/sessionState'
import { useI18n } from '@/composables/useI18n'
import type { MessageKey } from '@/locales'
import { useSessionStore } from '@/stores/session'

const { t } = useI18n()
const session = useSessionStore()

const STATUS_LABEL: Record<AuthStatus, MessageKey> = {
  unconfigured: 'session.status.unconfigured',
  anonymous: 'session.status.anonymous',
  authorizing: 'session.status.authorizing',
  authenticated: 'session.status.authenticated',
  refreshing: 'session.status.refreshing',
  expired: 'session.status.expired',
}

const statusLabel = computed(() => t(STATUS_LABEL[session.status]))
const severity = computed(() => {
  if (session.isAuthenticated) return 'success'
  return AUTH_RUNTIME_ENABLED ? 'warn' : 'secondary'
})
const subjectLabel = computed(() => session.subject ?? '—')
const permissionsLabel = computed(() =>
  session.permissions.length === 0
    ? t('session.permissions.none')
    : session.permissions.join(' · '),
)
</script>

<template>
  <Card data-testid="session-card">
    <template #title>
      <span class="text-base font-semibold">{{ t('session.title') }}</span>
    </template>
    <template #content>
      <dl class="space-y-3">
        <div class="flex items-center justify-between gap-3">
          <dt class="text-xs font-medium text-slate-500">{{ t('session.status.label') }}</dt>
          <dd>
            <Tag data-testid="session-status" :value="statusLabel" :severity="severity" />
          </dd>
        </div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-xs font-medium text-slate-500">{{ t('session.subject') }}</dt>
          <dd data-testid="session-subject" class="font-mono text-sm text-slate-900" dir="ltr">
            {{ subjectLabel }}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-medium text-slate-500">{{ t('session.permissions') }}</dt>
          <dd data-testid="session-permissions" class="mt-1 text-sm text-slate-700">
            {{ permissionsLabel }}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-medium text-slate-500">{{ t('session.storage') }}</dt>
          <dd data-testid="session-storage" class="mt-1 text-sm text-slate-700">
            {{ t('session.storage.value') }}
          </dd>
        </div>
      </dl>
      <p v-if="!AUTH_RUNTIME_ENABLED" class="mt-3 text-xs leading-5 text-amber-700">
        {{ t('session.contractPending') }}
      </p>
      <p class="mt-2 text-[11px] leading-5 text-slate-400">{{ t('session.note') }}</p>
    </template>
  </Card>
</template>
