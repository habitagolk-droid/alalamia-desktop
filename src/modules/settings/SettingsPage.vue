<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import PageHeader from '@/components/ui/PageHeader.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import DeviceAccessPolicy from '@/components/operations/DeviceAccessPolicy.vue'
import { useI18n } from '@/composables/useI18n'
import { useConnectionState } from '@/composables/useConnectionState'
import { useSessionStore } from '@/stores/session'
import { useAppLifecycleStore } from '@/app/lifecycle'

const router = useRouter()
const { t, locale, direction, setLocale } = useI18n()
const { connection } = useConnectionState()
const session = useSessionStore()
const lifecycle = useAppLifecycleStore()
const operationsModules = ['settings', 'devices', 'security'] as const

const baseUrlLabel = computed(() => lifecycle.settings.apiBaseUrl ?? t('settings.connection.notConfiguredValue'))
const localeOptions = [
  { code: 'ar', labelKey: 'locale.ar' },
  { code: 'en', labelKey: 'locale.en' },
] as const

async function chooseLocale(code: 'ar' | 'en'): Promise<void> {
  setLocale(code)
  await lifecycle.setLocale(code)
}

async function editConnection(): Promise<void> {
  await router.push({ name: 'setup' })
}

async function signOut(): Promise<void> {
  await session.signOut()
  await lifecycle.setActiveStore(null)
  lifecycle.setPhase('ready_for_login')
  await router.replace({ name: 'login' })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('page.settings.title')"
      :description="t('page.settings.description')"
    />

    <Card data-testid="language-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('settings.language.title') }}</span>
      </template>
      <template #content>
        <p class="text-sm leading-6 text-slate-600">{{ t('settings.language.body') }}</p>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <button
            v-for="option in localeOptions"
            :key="option.code"
            type="button"
            :data-testid="`settings-locale-${option.code}`"
            :aria-pressed="locale === option.code"
            class="rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            :class="
              locale === option.code
                ? 'border-brand-600 bg-brand-50 text-brand-700'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            "
            @click="chooseLocale(option.code)"
          >
            {{ t(option.labelKey) }}
          </button>
          <span class="ms-auto text-xs text-slate-500">
            {{ t('theme.dir') }}:
            <span class="font-mono" dir="ltr">{{ direction }}</span>
          </span>
        </div>
      </template>
    </Card>

    <Card data-testid="settings-connection-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('settings.connection.title') }}</span>
      </template>
      <template #content>
        <p class="text-sm leading-6 text-slate-600">{{ t('setup.connection.body') }}</p>
        <dl class="mt-4 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.connection.status') }}</dt>
            <dd>
              <Tag :value="t(connection.labelKey)" :severity="connection.state === 'configured' ? 'info' : 'warn'" />
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.connection.baseUrl') }}</dt>
            <dd data-testid="settings-base-url" class="break-all font-mono text-sm text-slate-900" dir="ltr">
              {{ baseUrlLabel }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.connection.timeout') }}</dt>
            <dd class="font-mono text-sm text-slate-900" dir="ltr">
              {{ lifecycle.settings.timeoutMs }} {{ t('unit.milliseconds') }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.connection.secureStore') }}</dt>
            <dd data-testid="settings-secure-store" class="text-sm text-slate-900">
              {{ lifecycle.secureStore ? t('settings.connection.secureStoreAvailable') : t('settings.connection.secureStoreMissing') }}
            </dd>
          </div>
        </dl>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <Button
            data-testid="settings-edit-connection"
            :label="t('settings.connection.change')"
            icon="pi pi-pencil"
            severity="secondary"
            outlined
            size="small"
            @click="editConnection"
          />
        </div>
      </template>
    </Card>

    <Card data-testid="settings-auth-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('settings.session.title') }}</span>
      </template>
      <template #content>
        <p class="text-sm leading-6 text-slate-600">{{ t('settings.session.body') }}</p>
        <dl class="mt-4 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.session.user') }}</dt>
            <dd data-testid="settings-session-user" class="text-sm text-slate-900">{{ session.userName ?? '—' }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.session.store') }}</dt>
            <dd data-testid="settings-session-store" class="text-sm text-slate-900">{{ session.activeStore?.name ?? '—' }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-xs font-medium text-slate-500">{{ t('settings.session.persisted') }}</dt>
            <dd data-testid="settings-session-persisted" class="text-sm text-slate-900">
              {{ session.persisted ? t('settings.session.persistedYes') : t('settings.session.persistedNo') }}
            </dd>
          </div>
        </dl>
        <Button
          data-testid="settings-sign-out"
          class="mt-4"
          :label="t('settings.session.signOut')"
          icon="pi pi-sign-out"
          severity="danger"
          outlined
          size="small"
          @click="signOut"
        />
      </template>
    </Card>

    <Card data-testid="settings-about-card">
      <template #title>
        <span class="text-base font-semibold">{{ t('settings.about.title') }}</span>
      </template>
      <template #content>
        <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.name') }}</dt>
            <dd class="mt-1 text-sm text-slate-900">{{ t('app.name') }}</dd>
          </div>
          <div>
            <dt class="text-xs font-medium text-slate-500">{{ t('dashboard.identity.identifier') }}</dt>
            <dd class="mt-1 font-mono text-sm text-slate-900" dir="ltr">shop.alalamia.desktop</dd>
          </div>
        </dl>
      </template>
    </Card>

    <OperationsReadinessPanel :modules="operationsModules" />
    <DeviceAccessPolicy />
  </div>
</template>
