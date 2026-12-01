<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import ErpLayout from '@/layouts/ErpLayout.vue'
import { useAppLifecycleStore } from '@/app/lifecycle'

const route = useRoute()
const lifecycle = useAppLifecycleStore()
/** Setup, login, store picker and the forbidden page render outside the ERP shell. */
const bare = computed(() => route.meta.public === true)
const fatal = computed(() => lifecycle.phase === 'fatal_error')
</script>

<template>
  <div v-if="fatal" data-testid="fatal-error" class="flex h-full items-center justify-center bg-white px-6">
    <div class="max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
      <i class="pi pi-exclamation-triangle text-2xl text-red-600" aria-hidden="true" />
      <h1 class="mt-3 text-lg font-semibold text-red-900">تعذّر تحميل إعدادات التطبيق</h1>
      <p class="mt-2 text-sm leading-6 text-red-800">
        لم يتمكّن التطبيق من قراءة ملف الإعدادات. أعد تشغيل التطبيق، وإذا تكرّر الخطأ راجع مسؤول النظام.
      </p>
      <p v-if="lifecycle.fatalError" class="mt-2 font-mono text-xs text-red-700" dir="ltr">{{ lifecycle.fatalError }}</p>
    </div>
  </div>
  <RouterView v-else-if="bare" />
  <ErpLayout v-else>
    <RouterView />
  </ErpLayout>
</template>
