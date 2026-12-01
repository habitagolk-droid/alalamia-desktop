<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useI18n } from '@/composables/useI18n'

const router = useRouter()
const { t, direction } = useI18n()

async function backToDashboard(): Promise<void> {
  await router.replace({ name: 'dashboard' })
}
</script>

<template>
  <div data-testid="forbidden" :dir="direction" class="flex min-h-full items-center justify-center bg-white px-4 py-10">
    <div class="w-full max-w-lg rounded-2xl border border-slate-200 p-8 text-center">
      <i class="pi pi-lock text-3xl text-slate-400" aria-hidden="true" />
      <h1 class="mt-4 text-xl font-semibold text-slate-900">{{ t('forbidden.title') }}</h1>
      <p class="mt-2 text-sm leading-6 text-slate-600">{{ t('forbidden.body') }}</p>
      <Button
        data-testid="forbidden-back"
        class="mt-6"
        :label="t('forbidden.back')"
        icon="pi pi-arrow-left"
        @click="backToDashboard"
      />
    </div>
  </div>
</template>
