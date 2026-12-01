<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Message from 'primevue/message'
import { useI18n } from '@/composables/useI18n'
import { apiEnv } from '@/api'
import { ApiError } from '@/api/errors'
import { useSessionStore } from '@/stores/session'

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

const email = ref('')
const password = ref('')
const busy = ref(false)
const failureKey = ref<'credentials' | 'throttled' | 'network' | 'contract' | 'unknown' | null>(null)

const configured = computed(() => props.configured ?? apiEnv.baseUrl !== null)

function classify(error: unknown): typeof failureKey.value {
  if (error instanceof ApiError) {
    if (error.kind === 'http' && (error.status === 401 || error.status === 403)) return 'credentials'
    if (error.kind === 'http' && error.status === 429) return 'throttled'
    if (error.kind === 'network' || error.kind === 'timeout') return 'network'
    if (error.kind === 'parse' || error.kind === 'contract') return 'contract'
  }
  return 'unknown'
}

async function submit(): Promise<void> {
  if (busy.value) return
  busy.value = true
  failureKey.value = null
  try {
    const ok = await session.signIn(email.value, password.value)
    if (!ok) {
      failureKey.value = 'unknown'
      return
    }
    password.value = ''
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.replace(redirect)
  } catch (error) {
    failureKey.value = classify(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex min-h-full items-center justify-center bg-white px-4 py-10">
    <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 class="text-xl font-semibold text-slate-900">{{ t('auth.title') }}</h1>
      <p class="mt-1 text-sm text-slate-500">{{ t('auth.subtitle') }}</p>
      <p v-if="apiEnv.baseUrl" class="mt-2 text-xs text-slate-400" dir="ltr">{{ apiEnv.baseUrl }}</p>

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
          :label="t('auth.submit')"
          icon="pi pi-sign-in"
          class="w-full"
          :loading="busy"
          :disabled="!configured || busy"
        />
      </form>

      <p class="mt-6 text-[11px] leading-5 text-slate-400">{{ t('auth.note') }}</p>
    </div>
  </div>
</template>
