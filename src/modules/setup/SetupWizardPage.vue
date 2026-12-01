<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useI18n } from '@/composables/useI18n'
import { useAppStore } from '@/stores/app'
import { evaluateReadiness, useAppLifecycleStore, urlProblemKey } from '@/app/lifecycle'
import { normalizeApiBaseUrl, type RuntimeSettings } from '@/config/runtimeSettings'
import type { ConnectionProbe } from '@/config/connectionProbe'
import type { LocaleCode, MessageKey } from '@/locales'

const router = useRouter()
const app = useAppStore()
const lifecycle = useAppLifecycleStore()
const { t, direction } = useI18n()

type Step = 'welcome' | 'connection' | 'checks' | 'finish'
// Re-entering the wizard from the login screen means "the saved connection is wrong", so the
// operator lands directly on the field they came to change.
const step = ref<Step>(lifecycle.isConfigured ? 'connection' : 'welcome')
const candidate = ref(lifecycle.settings.apiBaseUrl ?? '')
const busy = ref(false)
const saving = ref(false)
const probe = ref<ConnectionProbe | null>(lifecycle.probe)
const touched = ref(false)

const steps: ReadonlyArray<{ key: Step; labelKey: MessageKey }> = [
  { key: 'welcome', labelKey: 'setup.step.welcome' },
  { key: 'connection', labelKey: 'setup.step.connection' },
  { key: 'checks', labelKey: 'setup.step.checks' },
  { key: 'finish', labelKey: 'setup.step.finish' },
]
const stepIndex = computed(() => steps.findIndex((entry) => entry.key === step.value))

const normalized = computed(() => normalizeApiBaseUrl(candidate.value))
const urlProblem = computed(() => (touched.value ? normalizeApiBaseUrl(candidate.value).problem : null))
const previewHost = computed(() => {
  const url = normalized.value.baseUrl
  if (url === null) return null
  try {
    return new URL(url).host
  } catch {
    return null
  }
})

const probeMessageKey = computed<MessageKey | null>(() => {
  if (probe.value === null) return null
  return `setup.probe.${probe.value.outcome}` as MessageKey
})
const probeSeverity = computed<'success' | 'error'>(() => (probe.value?.ok ? 'success' : 'error'))
const canContinueConnection = computed(() => probe.value?.ok === true && normalized.value.baseUrl !== null)

/**
 * The checks describe the candidate the operator is about to save, not the connection that was
 * saved earlier — otherwise the settings item can never pass and the wizard dead-ends.
 */
const candidateSettings = computed<RuntimeSettings>(() => ({
  ...lifecycle.settings,
  apiBaseUrl: normalized.value.baseUrl,
  backendHost: previewHost.value,
}))
const checks = computed(() =>
  evaluateReadiness({
    settings: candidateSettings.value,
    probe: probe.value,
    secureStore: lifecycle.secureStore,
    online: lifecycle.online,
  }),
)
const blocking = computed(() => checks.value.some((item) => item.status === 'fail'))

function chooseLocale(code: LocaleCode): void {
  app.setLocale(code)
  void lifecycle.setLocale(code)
}

function start(): void {
  step.value = 'connection'
}

async function testConnection(): Promise<void> {
  touched.value = true
  if (normalized.value.baseUrl === null) return
  busy.value = true
  try {
    probe.value = await lifecycle.testConnection(candidate.value)
  } finally {
    busy.value = false
  }
}

async function runChecks(): Promise<void> {
  busy.value = true
  try {
    if (normalized.value.baseUrl !== null) {
      probe.value = await lifecycle.testConnection(candidate.value)
    }
  } finally {
    busy.value = false
  }
}

async function toChecks(): Promise<void> {
  if (!canContinueConnection.value) return
  step.value = 'checks'
  await runChecks()
}

async function commit(): Promise<void> {
  if (blocking.value || saving.value) return
  saving.value = true
  try {
    const result = await lifecycle.saveConnection(candidate.value)
    if (result.ok) step.value = 'finish'
  } finally {
    saving.value = false
  }
}

async function goToLogin(): Promise<void> {
  await router.replace({ name: 'login' })
}

onMounted(() => {
  if (lifecycle.isConfigured) {
    step.value = 'connection'
    touched.value = true
    void runChecks()
  }
})
</script>

<template>
  <div data-testid="setup-wizard" :dir="direction" class="flex min-h-full items-center justify-center bg-white px-4 py-10">
    <div class="w-full max-w-3xl">
      <header class="mb-6 flex items-center gap-3">
        <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white" aria-hidden="true">
          ع
        </span>
        <div class="min-w-0">
          <h1 class="text-lg font-semibold text-slate-900">{{ t('app.name') }}</h1>
          <p class="text-xs text-slate-500">{{ t('setup.title') }}</p>
        </div>
      </header>

      <ol data-testid="setup-steps" class="mb-6 flex flex-wrap items-center gap-2 text-xs">
        <li
          v-for="(entry, index) in steps"
          :key="entry.key"
          :data-testid="`setup-step-${entry.key}`"
          :data-active="index === stepIndex ? 'true' : 'false'"
          class="flex items-center gap-2 rounded-full border px-3 py-1.5"
          :class="
            index === stepIndex
              ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700'
              : index < stepIndex
                ? 'border-slate-200 text-slate-500'
                : 'border-slate-200 text-slate-400'
          "
        >
          <span class="font-mono">{{ index + 1 }}</span>
          {{ t(entry.labelKey) }}
        </li>
      </ol>

      <section v-if="step === 'welcome'" data-testid="setup-welcome" class="rounded-2xl border border-slate-200 p-8">
        <h2 class="text-xl font-semibold text-slate-900">{{ t('setup.welcome.headline') }}</h2>
        <p class="mt-3 text-sm leading-7 text-slate-600">{{ t('setup.welcome.body') }}</p>
        <ul class="mt-5 space-y-2 text-sm text-slate-600">
          <li class="flex items-start gap-2"><i class="pi pi-check-circle mt-1 text-brand-600" aria-hidden="true" />{{ t('setup.welcome.point1') }}</li>
          <li class="flex items-start gap-2"><i class="pi pi-check-circle mt-1 text-brand-600" aria-hidden="true" />{{ t('setup.welcome.point2') }}</li>
          <li class="flex items-start gap-2"><i class="pi pi-check-circle mt-1 text-brand-600" aria-hidden="true" />{{ t('setup.welcome.point3') }}</li>
        </ul>

        <fieldset class="mt-6">
          <legend class="mb-2 text-sm font-medium text-slate-700">{{ t('setup.language.label') }}</legend>
          <div class="flex gap-2">
            <button
              v-for="option in ([{ code: 'ar', labelKey: 'locale.ar' }, { code: 'en', labelKey: 'locale.en' }] as const)"
              :key="option.code"
              type="button"
              :data-testid="`setup-locale-${option.code}`"
              :aria-pressed="app.locale === option.code"
              class="rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
              :class="
                app.locale === option.code
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              "
              @click="chooseLocale(option.code)"
            >
              {{ t(option.labelKey) }}
            </button>
          </div>
        </fieldset>

        <Button
          data-testid="setup-start"
          class="mt-8 w-full"
          :label="t('setup.welcome.start')"
          icon="pi pi-arrow-left"
          @click="start"
        />
      </section>

      <section v-if="step === 'connection'" data-testid="setup-connection" class="rounded-2xl border border-slate-200 p-8">
        <h2 class="text-xl font-semibold text-slate-900">{{ t('setup.connection.title') }}</h2>
        <p class="mt-2 text-sm leading-6 text-slate-600">{{ t('setup.connection.body') }}</p>

        <label for="setup-base-url" class="mt-6 mb-1 block text-sm font-medium text-slate-700">
          {{ t('setup.connection.label') }}
        </label>
        <InputText
          id="setup-base-url"
          v-model="candidate"
          data-testid="setup-base-url"
          dir="ltr"
          class="w-full"
          :placeholder="t('setup.connection.placeholder')"
          :invalid="urlProblem !== null"
          @blur="touched = true"
          @keyup.enter="testConnection"
        />
        <p class="mt-2 text-xs leading-5 text-slate-500">{{ t('setup.connection.hint') }}</p>
        <p v-if="previewHost" data-testid="setup-host-preview" class="mt-1 font-mono text-xs text-slate-500" dir="ltr">
          {{ previewHost }}
        </p>
        <p v-if="urlProblem" data-testid="setup-url-problem" class="mt-2 text-xs font-medium text-red-600">
          {{ t(urlProblemKey(urlProblem)) }}
        </p>

        <div class="mt-5 flex flex-wrap items-center gap-3">
          <Button
            data-testid="setup-test"
            :label="busy ? t('setup.connection.testing') : t('setup.connection.test')"
            icon="pi pi-bolt"
            :loading="busy"
            :disabled="busy"
            @click="testConnection"
          />
        </div>

        <Message
          v-if="probe && probeMessageKey"
          data-testid="setup-probe-result"
          :severity="probeSeverity"
          :closable="false"
          class="mt-5"
        >
          <div class="space-y-1">
            <p class="font-medium">{{ t(probeMessageKey) }}</p>
            <dl class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
              <div v-if="probe.status !== null">
                <dt class="text-slate-500">HTTP</dt>
                <dd class="font-mono" dir="ltr">{{ probe.status }}</dd>
              </div>
              <div v-if="probe.apiVersion">
                <dt class="text-slate-500">{{ t('setup.connection.apiVersion') }}</dt>
                <dd class="font-mono" dir="ltr">{{ probe.apiVersion }}</dd>
              </div>
              <div>
                <dt class="text-slate-500">{{ t('setup.connection.latency') }}</dt>
                <dd class="font-mono" dir="ltr">{{ probe.latencyMs }} ms</dd>
              </div>
            </dl>
            <p v-if="probe.detail" class="text-xs text-slate-500">
              {{ t('setup.probe.detail') }}: <span dir="ltr" class="font-mono">{{ probe.detail }}</span>
            </p>
          </div>
        </Message>

        <div class="mt-8 flex items-center justify-between gap-3">
          <Button
            data-testid="setup-back-welcome"
            :label="t('setup.connection.back')"
            severity="secondary"
            text
            @click="step = 'welcome'"
          />
          <Button
            data-testid="setup-to-checks"
            :label="t('setup.connection.next')"
            icon="pi pi-arrow-left"
            :disabled="!canContinueConnection"
            @click="toChecks"
          />
        </div>
      </section>

      <section v-if="step === 'checks'" data-testid="setup-checks" class="rounded-2xl border border-slate-200 p-8">
        <h2 class="text-xl font-semibold text-slate-900">{{ t('setup.checks.title') }}</h2>
        <p class="mt-2 text-sm leading-6 text-slate-600">{{ t('setup.checks.body') }}</p>

        <ul data-testid="setup-check-list" class="mt-6 space-y-2">
          <li
            v-for="item in checks"
            :key="item.key"
            :data-testid="`setup-check-${item.key}`"
            :data-status="item.status"
            class="flex items-start gap-3 rounded-xl border border-slate-200 px-4 py-3"
          >
            <i
              class="mt-0.5 text-base"
              :class="{
                'pi pi-check-circle text-emerald-600': item.status === 'pass',
                'pi pi-exclamation-triangle text-amber-500': item.status === 'warn',
                'pi pi-times-circle text-red-600': item.status === 'fail',
              }"
              aria-hidden="true"
            />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-slate-800">{{ t(`setup.checks.item.${item.key}` as MessageKey) }}</p>
              <p class="text-xs text-slate-500">
                {{ t(`setup.checks.status.${item.status}` as MessageKey) }}
                <span v-if="item.detail" class="font-mono text-slate-400" dir="ltr"> - {{ item.detail }}</span>
              </p>
              <p
                v-if="item.status !== 'pass'"
                data-testid="setup-check-fix"
                class="mt-1 text-xs leading-5 text-slate-600"
              >
                {{ t(`setup.checks.fix.${item.key}` as MessageKey) }}
              </p>
            </div>
          </li>
        </ul>

        <Message v-if="blocking" data-testid="setup-blocked" severity="error" class="mt-4" :closable="false">
          {{ t('setup.checks.blocked') }}
        </Message>

        <div class="mt-8 flex items-center justify-between gap-3">
          <Button
            data-testid="setup-back-connection"
            :label="t('setup.connection.back')"
            severity="secondary"
            text
            @click="step = 'connection'"
          />
          <div class="flex items-center gap-2">
            <Button
              data-testid="setup-rerun-checks"
              :label="t('setup.checks.rerun')"
              severity="secondary"
              outlined
              :loading="busy"
              :disabled="busy"
              @click="runChecks"
            />
            <Button
              data-testid="setup-commit"
              :label="t('setup.connection.next')"
              icon="pi pi-arrow-left"
              :loading="saving"
              :disabled="blocking || saving"
              @click="commit"
            />
          </div>
        </div>
      </section>

      <section v-if="step === 'finish'" data-testid="setup-finish" class="rounded-2xl border border-slate-200 p-8">
        <h2 class="text-xl font-semibold text-slate-900">{{ t('setup.finish.title') }}</h2>
        <p class="mt-2 text-sm leading-6 text-slate-600">{{ t('setup.finish.body') }}</p>

        <dl class="mt-6 space-y-3 text-sm">
          <div class="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
            <dt class="text-slate-500">{{ t('setup.finish.host') }}</dt>
            <dd class="break-all font-mono text-slate-900" dir="ltr" data-testid="setup-saved-host">
              {{ lifecycle.settings.apiBaseUrl }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
            <dt class="text-slate-500">{{ t('setup.finish.session') }}</dt>
            <dd class="text-slate-900" data-testid="setup-session-mode">
              {{ lifecycle.secureStore ? t('setup.finish.session.persistent') : t('setup.finish.session.memory') }}
            </dd>
          </div>
        </dl>

        <Button
          data-testid="setup-go-login"
          class="mt-8 w-full"
          :label="t('setup.finish.goToLogin')"
          icon="pi pi-sign-in"
          @click="goToLogin"
        />
        <p class="mt-4 text-[11px] leading-5 text-slate-400">{{ t('setup.finish.note') }}</p>
      </section>
    </div>
  </div>
</template>
