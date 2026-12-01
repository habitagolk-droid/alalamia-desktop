<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { buildNavigation } from '@/modules/registry'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import { useI18n } from '@/composables/useI18n'

const store = useAppStore()
const session = useSessionStore()
const { t } = useI18n()
const collapsed = computed(() => store.sidebarCollapsed)

/**
 * The sidebar is a projection of the module registry filtered by the grants the backend returned,
 * so an empty menu can only mean "no permission", never "the app failed to load".
 */
const groups = computed(() => buildNavigation({ can: (permission) => session.can(permission) }))
</script>

<template>
  <aside
    data-testid="app-sidebar"
    :data-collapsed="collapsed ? 'true' : 'false'"
    class="flex h-full shrink-0 flex-col border-e border-slate-200 bg-white transition-[width] duration-200"
    :class="collapsed ? 'w-[76px]' : 'w-64'"
  >
    <div class="flex h-16 items-center gap-3 border-b border-slate-200 px-4" :class="collapsed && 'justify-center px-2'">
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-base font-bold text-white"
        aria-hidden="true"
      >
        ع
      </span>
      <span v-if="!collapsed" class="min-w-0">
        <span class="block truncate text-[13px] font-semibold leading-tight text-slate-900">{{ t('app.name') }}</span>
        <span class="block truncate text-[11px] text-slate-500">{{ t('app.workspace') }}</span>
      </span>
    </div>

    <nav class="app-scrollbar flex-1 overflow-y-auto px-2 py-3" :aria-label="t('app.workspace')">
      <div v-for="group in groups" :key="group.key" class="mb-4" :data-testid="`nav-group-${group.key}`">
        <p
          v-if="!collapsed"
          class="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
        >
          {{ t(group.labelKey) }}
        </p>
        <ul class="space-y-1">
          <li v-for="item in group.items" :key="item.key">
            <RouterLink
              :to="{ name: item.routeName }"
              :data-testid="`nav-item-${item.key}`"
              :data-availability="item.support === 'partial' ? 'partial' : 'available'"
              :title="collapsed ? t(item.labelKey) : undefined"
              class="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              active-class="bg-brand-50 font-semibold text-brand-700"
              :class="collapsed ? 'justify-center' : ''"
            >
              <i :class="item.icon" class="w-4 shrink-0 text-center text-base" aria-hidden="true" />
              <span v-if="!collapsed" data-testid="nav-label" class="truncate">
                {{ t(item.labelKey) }}
              </span>
              <span
                v-if="!collapsed && item.support === 'partial'"
                data-testid="nav-partial"
                class="ms-auto rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
              >
                {{ t('nav.partial') }}
              </span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </nav>

    <div v-if="!collapsed" class="border-t border-slate-200 px-4 py-3">
      <p class="text-[11px] leading-5 text-slate-400">{{ t('app.suite') }}</p>
    </div>
  </aside>
</template>
