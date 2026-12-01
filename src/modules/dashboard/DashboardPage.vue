<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SessionStatusCard from '@/modules/dashboard/SessionStatusCard.vue'
import StoreMetricsCard from '@/modules/dashboard/StoreMetricsCard.vue'
import { useI18n } from '@/composables/useI18n'
import { useConnectionState } from '@/composables/useConnectionState'
import { useAppMetadataQuery } from '@/queries/appMetadata'
import { isTauriRuntime } from '@/lib/tauri'
import { useAppLifecycleStore } from '@/app/lifecycle'
import { VERIFIED_CONTRACTS } from '@/api/contracts'
import { AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import { NAVIGATION_GROUPS } from '@/router/navigation'

const { t } = useI18n()
const { connection } = useConnectionState()
const lifecycle = useAppLifecycleStore()
const inTauri = isTauriRuntime()
const { data: metadata, isPending } = useAppMetadataQuery()

const loadingIdentity = computed(() => inTauri && isPending.value)
const runtimeLabel = computed(() => (inTauri ? t('runtime.tauri') : t('runtime.browser')))
const modules = computed(() => NAVIGATION_GROUPS.flatMap((group) => group.items))
const contractCount = Object.keys(VERIFIED_CONTRACTS).length
const availableModules = computed(() => modules.value.filter((item) => item.availability === 'available').length)
const authRuntimeLabel = computed(() =>
  AUTH_RUNTIME_ENABLED ? t('dashboard.contracts.enabled') : t('dashboard.contracts.disabled'),
)
const baseUrlLabel = computed(() => lifecycle.settings.apiBaseUrl ?? t('dashboard.connection.unset'))
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('page.dashboard.title')"
      :description="t('page.dashboard.description')"
    />

    <StoreMetricsCard />

    <div class="grid gap-4 lg:grid-cols-2">
      <Card data-testid="identity-card">
        <template #title>
          <span class="text-base font-semibold">{{ t('dashboard.identity.title') }}</span>
        </template>
        <template #content>
          <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.name') }}</dt>
              <dd class="mt-1 text-sm text-slate-900">
                <Skeleton v-if="loadingIdentity" width="10rem" height="1rem" />
                <template v-else>{{ metadata?.name ?? t('app.name') }}</template>
              </dd>
            </div>
            <div>
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.identifier') }}</dt>
              <dd class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
                <Skeleton v-if="loadingIdentity" width="12rem" height="1rem" />
                <template v-else>{{ metadata?.identifier ?? 'shop.alalamia.desktop' }}</template>
              </dd>
            </div>
            <div>
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.version') }}</dt>
              <dd class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
                <Skeleton v-if="loadingIdentity" width="5rem" height="1rem" />
                <template v-else>{{ metadata?.version ?? '—' }}</template>
              </dd>
            </div>
            <div>
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.runtime') }}</dt>
              <dd data-testid="runtime-value" class="mt-1 text-sm text-slate-900">{{ runtimeLabel }}</dd>
            </div>
          </dl>
        </template>
      </Card>

      <Card data-testid="connection-card">
        <template #title>
          <span class="text-base font-semibold">{{ t('dashboard.connection.title') }}</span>
        </template>
        <template #content>
          <dl class="space-y-3">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-xs font-medium text-slate-500">{{ t('settings.connection.status') }}</dt>
              <dd>
                <Tag
                  data-testid="connection-card-state"
                  :value="t(connection.labelKey)"
                  :severity="connection.state === 'configured' ? 'info' : 'warn'"
                />
              </dd>
            </div>
            <div>
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.connection.baseUrl') }}</dt>
              <dd data-testid="base-url-value" class="mt-1 break-all font-mono text-sm text-slate-900" dir="ltr">
                {{ baseUrlLabel }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.connection.timeout') }}</dt>
              <dd class="font-mono text-sm text-slate-900" dir="ltr">
                {{ lifecycle.settings.timeoutMs }} {{ t('unit.milliseconds') }}
              </dd>
            </div>
          </dl>
          <p class="mt-3 text-xs leading-5 text-slate-500">{{ t(connection.hintKey) }}</p>
          <p class="mt-1 text-[11px] text-slate-400">{{ t('dashboard.connection.envHint') }}</p>
        </template>
      </Card>

      <SessionStatusCard />
    </div>

    <Card data-testid="contracts-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('dashboard.contracts.title') }}</span>
      </template>
      <template #content>
        <p class="mb-3 text-sm text-slate-500">{{ t('dashboard.contracts.body') }}</p>
        <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.contracts.verified') }}</dt>
            <dd data-testid="contracts-verified-value" class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
              {{ contractCount }}
            </dd>
          </div>
          <div>
            <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.contracts.modules') }}</dt>
            <dd data-testid="contracts-modules-value" class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
              {{ availableModules }} / {{ modules.length }}
            </dd>
          </div>
          <div>
            <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.contracts.auth') }}</dt>
            <dd data-testid="contracts-auth-value" class="mt-1 text-sm text-slate-900">
              {{ authRuntimeLabel }}
            </dd>
          </div>
        </dl>
      </template>
    </Card>

    <Card data-testid="modules-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('dashboard.modules.title') }}</span>
      </template>
      <template #content>
        <p class="mb-4 text-sm text-slate-500">{{ t('dashboard.modules.body') }}</p>
        <ul class="divide-y divide-slate-100">
          <li
            v-for="item in modules"
            :key="item.key"
            class="flex items-center justify-between gap-3 py-2"
          >
            <span class="flex items-center gap-2 text-sm text-slate-700">
              <i :class="item.icon" class="text-slate-400" aria-hidden="true" />
              {{ t(item.labelKey) }}
            </span>
            <Tag
              :value="item.availability === 'available' ? t('status.available') : t('status.placeholder')"
              :severity="item.availability === 'available' ? 'success' : 'secondary'"
            />
          </li>
        </ul>
      </template>
    </Card>

    <Card data-testid="security-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('dashboard.security.title') }}</span>
      </template>
      <template #content>
        <p class="text-sm leading-6 text-slate-600">{{ t('dashboard.security.body') }}</p>
      </template>
    </Card>

    <EmptyState
      icon="pi pi-database"
      :title="t('empty.title')"
      :description="t('empty.dashboard')"
    />
  </div>
</template>
