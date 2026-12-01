<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { RouterView } from 'vue-router'
import AppSidebar from '@/components/navigation/AppSidebar.vue'
import AppTopbar from '@/components/navigation/AppTopbar.vue'
import { useAppStore } from '@/stores/app'
import { useDocumentLocale } from '@/composables/useDocumentLocale'
import { useNetworkState } from '@/composables/useNetworkState'
import { useI18n } from '@/composables/useI18n'

const COMPACT_QUERY = '(max-width: 1279px)'

const store = useAppStore()
const { t } = useI18n()
const { online } = useNetworkState()
useDocumentLocale()

let media: MediaQueryList | null = null
const syncSidebar = (matches: boolean): void => store.setSidebarCollapsed(matches)
const onMediaChange = (event: MediaQueryListEvent): void => syncSidebar(event.matches)

onMounted(() => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
  media = window.matchMedia(COMPACT_QUERY)
  syncSidebar(media.matches)
  media.addEventListener('change', onMediaChange)
})

onBeforeUnmount(() => {
  media?.removeEventListener('change', onMediaChange)
})
</script>

<template>
  <div
    data-testid="erp-layout"
    :dir="store.direction"
    class="flex h-full w-full overflow-hidden bg-white text-slate-900"
  >
    <AppSidebar />
    <div class="flex min-w-0 flex-1 flex-col">
      <AppTopbar />
      <p
        v-if="!online"
        data-testid="offline-banner"
        role="status"
        aria-live="polite"
        class="border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs font-medium text-amber-800"
      >
        {{ t('network.offline') }}
      </p>
      <main
        data-testid="workspace"
        class="app-scrollbar flex-1 overflow-y-auto bg-white px-6 py-6"
      >
        <div class="mx-auto w-full max-w-[1200px]">
          <RouterView />
        </div>
      </main>
    </div>
  </div>
</template>
