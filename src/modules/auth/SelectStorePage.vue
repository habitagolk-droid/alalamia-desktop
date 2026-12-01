<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useI18n } from '@/composables/useI18n'
import { useSessionStore } from '@/stores/session'
import { useAppLifecycleStore } from '@/app/lifecycle'

const router = useRouter()
const session = useSessionStore()
const lifecycle = useAppLifecycleStore()
const { t, direction } = useI18n()

const selected = ref<string | null>(session.activeStoreId)
const busy = ref(false)

async function confirm(): Promise<void> {
  if (selected.value === null || busy.value) return
  busy.value = true
  try {
    const chosen = session.chooseStore(selected.value)
    if (chosen === null) return
    await lifecycle.setActiveStore(chosen)
    lifecycle.setPhaseFromSession(true, false)
    await router.replace({ name: 'dashboard' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div data-testid="select-store" :dir="direction" class="flex min-h-full items-center justify-center bg-white px-4 py-10">
    <div class="w-full max-w-lg rounded-2xl border border-slate-200 p-8">
      <h1 class="text-xl font-semibold text-slate-900">{{ t('store.select.title') }}</h1>
      <p class="mt-2 text-sm leading-6 text-slate-600">{{ t('store.select.body') }}</p>

      <ul class="mt-6 space-y-2">
        <li v-for="store in session.stores" :key="store.id">
          <button
            type="button"
            :data-testid="`store-option-${store.id}`"
            :aria-pressed="selected === store.id"
            class="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start transition-colors"
            :class="
              selected === store.id
                ? 'border-brand-600 bg-brand-50'
                : 'border-slate-200 hover:bg-slate-50'
            "
            @click="selected = store.id"
          >
            <span class="min-w-0">
              <span class="block truncate text-sm font-semibold text-slate-900">{{ store.name }}</span>
              <span class="block truncate font-mono text-xs text-slate-500" dir="ltr">{{ store.slug }}</span>
            </span>
            <i v-if="selected === store.id" class="pi pi-check-circle text-brand-600" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <Button
        data-testid="store-confirm"
        class="mt-8 w-full"
        :label="t('store.select.confirm')"
        icon="pi pi-arrow-left"
        :disabled="selected === null || busy"
        :loading="busy"
        @click="confirm"
      />
    </div>
  </div>
</template>
