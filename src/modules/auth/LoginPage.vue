<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Message from 'primevue/message'
import { useI18n } from '@/composables/useI18n'
import { ApiError } from '@/api/errors'
import { useSessionStore } from '@/stores/session'
import { useAppLifecycleStore } from '@/app/lifecycle'

/**
 * `configured` is overridable so the form can be exercised without a live base URL. The explicit
 * `undefined` default matters: Vue casts an absent Boolean prop to `false`, which would otherwise
 * disable sign-in in every real build that does not pass the prop.
 */
const props = withDefaults(defineProps<{ configured?: boolean | undefined }>(), { configured: undefined })

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const lifecycle = useAppLifecycleStore()

const email = ref('')
const password = ref('')
const busy = ref(false)
const failureKey = ref<
  'credentials' | 'throttled' | 'network' | 'contract' | 'forbidden' | 'invalidInput' | 'storeMissing' | 'unknown' | null
>(null)

const configured = computed(() => props.configured ?? lifecycle.isConfigured)
const backendHost = computed(() => lifecycle.settings.backendHost ?? lifecycle.connection.host)
const sessionPersisted = computed(() => lifecycle.secureStore === true)

function classify(error: unknown): typeof failureKey.value {
  if (error instanceof ApiError) {
    if (error.kind === 'http') {
      if (error.status === 401) return 'credentials'
      if (error.status === 403) return 'forbidden'
      if (error.status === 422) return 'invalidInput'
      if (error.status === 429) return 'throttled'
    }
    if (error.kind === 'network' || error.kind === 'timeout') return 'network'
    if (error.kind === 'parse' || error.kind === 'contract') return 'contract'
    if (error.kind === 'not-configured') return 'network'
  }
  return 'unknown'
}

async function submit(): Promise<void> {
  if (busy.value || !configured.value) return
  busy.value = true
  failureKey.value = null
  lifecycle.setPhase('authenticating')
  try {
    const ok = await session.signIn(email.value, password.value)
    if (!ok) {
      failureKey.value = 'unknown'
      lifecycle.setPhaseFromSession(false, false)
      return
    }
    password.value = ''
    if (session.stores.length === 0) {
      failureKey.value = 'storeMissing'
      lifecycle.setPhaseFromSession(true, false)
      return
    }
    lifecycle.setPhaseFromSession(true, session.needsStoreSelection)
    if (session.needsStoreSelection) {
      await router.replace({ name: 'select-store' })
      return
    }
    await lifecycle.setActiveStore(session.activeStore?.id ?? null)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.replace(redirect)
  } catch (error) {
    failureKey.value = classify(error)
    lifecycle.setPhaseFromSession(false, false)
  } finally {
    busy.value = false
  }
}

async function changeConnection(): Promise<void> {
  await router.push({ name: 'setup' })
}
</script>

<template>
  <div class="flex min-h-full items-center justify-center bg-white px-4 py-10">
    <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 class="text-xl font-semibold text-slate-900">{{ t('auth.title') }}</h1>
      <p class="mt-1 text-sm text-slate-500">{{ t('auth.subtitle') }}</p>

      <div
        v-if="backendHost"
        data-testid="login-backend"
        class="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
      >
        <div class="min-w-0">
          <p class="text-[11px] font-medium text-slate-500">{{ t('auth.backend') }}</p>
          <p class="truncate font-mono text-xs text-slate-800" dir="ltr">{{ backendHost }}</p>
        </div>
        <button
          type="button"
          data-testid="login-change-connection"
          class="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
          @click="changeConnection"
        >
          {{ t('auth.changeConnection') }}
        </button>
      </div>

      <Message v-if="!configured" severity="warn" class="mt-4" data-testid="login-unconfigured">
        {{ t('auth.unconfigured') }}
      </Message>

      <Message v-if="failureKey" severity="error" class="mt-4" data-testid="login-error">
        {{ t(`auth.error.${failureKey}`) }}
      </Message>

      <form class="mt-6 space-y-4" @submit.prevent="submit">
        <div>
          <label for="login-email" class="mb-1 block text-sm font-medium text-slate-700">
            {{ t('auth.email') }}
          </label>
          <InputText
            id="login-email"
            v-model="email"
            data-testid="login-email"
            type="text"
            autocomplete="username"
            dir="ltr"
            class="w-full"
            :disabled="busy || !configured"
            required
          />
        </div>
        <div>
          <label for="login-password" class="mb-1 block text-sm font-medium text-slate-700">
            {{ t('auth.password') }}
          </label>
          <Password
            v-model="password"
            data-testid="login-password"
            input-id="login-password"
            :feedback="false"
            toggle-mask
            class="w-full"
            :input-props="{ autocomplete: 'current-password', dir: 'ltr', disabled: busy || !configured }"
            required
          />
        </div>
        <Button
          data-testid="login-submit"
          type="submit"
          :label="busy ? t('auth.waiting') : t('auth.submit')"
          icon="pi pi-sign-in"
          class="w-full"
          :loading="busy"
          :disabled="!configured || busy"
        />
      </form>

      <p data-testid="login-session-note" class="mt-5 text-[11px] leading-5 text-slate-400">
        {{ sessionPersisted ? t('settings.session.persistedYes') : t('settings.session.persistedNo') }}
      </p>
      <p class="mt-1 text-[11px] leading-5 text-slate-400">{{ t('auth.note') }}</p>
    </div>
  </div>
</template>
