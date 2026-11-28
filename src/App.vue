<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { isTauriRuntime } from '@/lib/tauri'
import { useAppMetadataQuery } from '@/queries/appMetadata'

const inTauri = isTauriRuntime()
const { data: metadata, isPending, isError, refetch } = useAppMetadataQuery()

const runtimeLabel = computed(() => (inTauri ? 'Tauri v2' : 'وضع المتصفح'))
const loading = computed(() => inTauri && isPending.value)
</script>

<template>
  <div class="flex h-full flex-col bg-slate-100" dir="rtl">
    <header class="border-b border-slate-200 bg-white shadow-sm">
      <div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <div class="flex items-center gap-3">
          <span
            class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white"
            aria-hidden="true"
          >
            ع
          </span>
          <div>
            <h1 class="text-lg font-semibold leading-tight text-slate-900">
              خدمة العملاء العالمية
            </h1>
            <p class="text-xs text-slate-500">تطبيق سطح المكتب لنظام إدارة الموارد</p>
          </div>
        </div>
        <Tag value="RTL" severity="success" icon="pi pi-align-right" />
      </div>
    </header>

    <main class="app-scrollbar flex-1 overflow-y-auto px-6 py-8">
      <div class="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-3">
        <Card class="lg:col-span-2">
          <template #title>
            <span class="text-base font-semibold">هوية التطبيق</span>
          </template>
          <template #content>
            <dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt class="text-xs font-medium text-slate-500">اسم التطبيق</dt>
                <dd class="mt-1 text-sm text-slate-900">
                  <Skeleton v-if="loading" width="10rem" height="1rem" />
                  <template v-else>{{ metadata?.name ?? '—' }}</template>
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">المُعرِّف</dt>
                <dd class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
                  <Skeleton v-if="loading" width="12rem" height="1rem" />
                  <template v-else>{{ metadata?.identifier ?? '—' }}</template>
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">الإصدار</dt>
                <dd class="mt-1 font-mono text-sm text-slate-900" dir="ltr">
                  <Skeleton v-if="loading" width="5rem" height="1rem" />
                  <template v-else>{{ metadata?.version ?? '—' }}</template>
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">بيئة التشغيل</dt>
                <dd class="mt-1 text-sm text-slate-900">{{ runtimeLabel }}</dd>
              </div>
            </dl>

            <div v-if="isError" class="mt-5 flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-4 py-3">
              <p class="text-sm text-amber-800">
                تعذّر قراءة بيانات التطبيق من النواة (Rust). شغّل التطبيق عبر Tauri.
              </p>
              <Button
                label="إعادة المحاولة"
                icon="pi pi-refresh"
                size="small"
                text
                @click="refetch()"
              />
            </div>
          </template>
        </Card>

        <Card>
          <template #title>
            <span class="text-base font-semibold">حزمة التقنيات</span>
          </template>
          <template #content>
            <ul class="space-y-2 text-sm text-slate-700">
              <li class="flex items-center justify-between gap-2">
                <span>Tauri</span><span class="font-mono text-xs text-slate-500">v2</span>
              </li>
              <li class="flex items-center justify-between gap-2">
                <span>Vue</span><span class="font-mono text-xs text-slate-500">3</span>
              </li>
              <li class="flex items-center justify-between gap-2">
                <span>Vite</span><span class="font-mono text-xs text-slate-500">5</span>
              </li>
              <li class="flex items-center justify-between gap-2">
                <span>PrimeVue</span><span class="font-mono text-xs text-slate-500">4</span>
              </li>
              <li class="flex items-center justify-between gap-2">
                <span>TypeScript</span><span class="font-mono text-xs text-slate-500">strict</span>
              </li>
            </ul>
          </template>
        </Card>
      </div>
    </main>

    <footer class="border-t border-slate-200 bg-white px-6 py-3">
      <p class="mx-auto w-full max-w-6xl text-center text-xs text-slate-500">
        أساس تطبيق سطح المكتب — المرحلة الأولى
      </p>
    </footer>
  </div>
</template>
