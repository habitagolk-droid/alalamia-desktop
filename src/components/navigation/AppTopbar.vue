<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Tag from 'primevue/tag'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useRouter } from 'vue-router'
import { useI18n } from '@/composables/useI18n'
import { useConnectionState } from '@/composables/useConnectionState'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import { useAppLifecycleStore } from '@/app/lifecycle'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const session = useSessionStore()
const lifecycle = useAppLifecycleStore()
const { t, locale, setLocale } = useI18n()
const { connection } = useConnectionState()

const pageTitle = computed(() => t(route.meta.titleKey))

const connectionSeverity = computed(() => {
  if (connection.value.state === 'configured') return 'info'
  if (connection.value.state === 'invalid') return 'danger'
  return 'warn'
})


const locales = [
  { code: 'ar', labelKey: 'locale.ar' },
  { code: 'en', labelKey: 'locale.en' },
] as const

const storeOptions = computed(() =>
  session.stores.map((entry) => ({ label: entry.name, value: entry.id })),
)
const activeStoreId = computed(() => session.activeStore?.id ?? null)

async function signOut(): Promise<void> {
  // The backend session is revoked first; local credentials and the persisted store are then
  // dropped, so a restart cannot resurrect the previous user.
  await session.signOut()
  await lifecycle.setActiveStore(null)
  lifecycle.setPhase('ready_for_login')
  await router.replace({ name: 'login' })
}

async function changeStore(value: string): Promise<void> {
  session.setActiveStore(value)
  await lifecycle.setActiveStore(value)
}
</script>

<template>
  <header
    data-testid="app-topbar"
    class="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4"
  >
    <button
      type="button"
      data-testid="sidebar-toggle"
      class="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      :aria-label="t('nav.toggle')"
      :aria-expanded="!store.sidebarCollapsed"
      @click="store.toggleSidebar()"
    >
      <i class="pi pi-bars" aria-hidden="true" />
    </button>

    <h2 data-testid="topbar-title" class="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">
      {{ pageTitle }}
    </h2>

    <Select
      v-if="session.isAuthenticated && storeOptions.length > 0"
      :model-value="activeStoreId"
      :options="storeOptions"
      option-label="label"
      option-value="value"
      data-testid="store-selector"
      class="w-48"
      size="small"
      :aria-label="t('store.label')"
      @update:model-value="changeStore"
    />

    <span v-if="session.userName" data-testid="topbar-user" class="hidden max-w-40 truncate text-xs text-slate-600 lg:inline">
      {{ session.userName }}
    </span>

    <Button
      v-if="session.isAuthenticated"
      :label="t('nav.logout')"
      icon="pi pi-sign-out"
      severity="secondary"
      text
      size="small"
      data-testid="logout"
      @click="signOut()"
    />

    <div class="flex items-center gap-2">
      <span class="hidden text-xs text-slate-500 lg:inline">{{ t('topbar.connection') }}</span>
      <Tag
        data-testid="connection-badge"
        :value="t(connection.labelKey)"
        :severity="connectionSeverity"
        :title="t(connection.hintKey)"
        :pt="{ root: { 'data-state': connection.state } }"
      />
    </div>

    <div
      class="flex items-center rounded-lg border border-slate-200 p-0.5"
      role="group"
      :aria-label="t('topbar.language')"
    >
      <button
        v-for="option in locales"
        :key="option.code"
        type="button"
        :data-testid="`locale-${option.code}`"
        :aria-pressed="locale === option.code"
        class="rounded-md px-2 py-1 text-xs font-medium transition-colors"
        :class="
          locale === option.code
            ? 'bg-brand-600 text-white'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
        "
        @click="setLocale(option.code)"
      >
        {{ t(option.labelKey) }}
      </button>
    </div>
  </header>
</template>
