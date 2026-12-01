<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import PageHeader from '@/components/ui/PageHeader.vue'
import { domainServices } from '@/api'
import { parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import { useSessionStore } from '@/stores/session'

interface DirectoryStore {
  id: string
  name: string
  slug: string | null
}

const props = defineProps<{ reader?: () => Promise<unknown> }>()

const { t } = useI18n()
const session = useSessionStore()
const directory = ref<readonly DirectoryStore[] | null>(null)
const failure = ref<string | null>(null)
const loading = ref(false)

const activeStoreId = computed(() => session.activeStore?.id ?? null)

/** The session's own memberships are authoritative for what the user may open. */
const rows = computed(() => {
  const names = new Map(directory.value?.map((entry) => [entry.id, entry.slug]) ?? [])
  return session.stores.map((store) => ({
    id: store.id,
    name: store.name,
    slug: names.get(store.id) ?? null,
  }))
})

async function loadDirectory(): Promise<void> {
  if (!session.isAuthenticated) return
  loading.value = true
  failure.value = null
  try {
    const body = await (props.reader ? props.reader() : domainServices.directory.stores<unknown>())
    directory.value = parseListEnvelope(body, (record) => ({
      id: String(record.id ?? ''),
      name: String(record.name ?? ''),
      slug: typeof record.slug === 'string' ? record.slug : null,
    })).items
  } catch (error) {
    directory.value = null
    failure.value = error instanceof Error ? error.message : 'directory_failed'
  } finally {
    loading.value = false
  }
}

function activate(id: string): void {
  session.setActiveStore(id)
}

onMounted(() => {
  void loadDirectory()
})
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.stores.title')" :description="t('page.stores.description')" />

    <div class="flex items-center gap-2">
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="loading"
        :disabled="!session.isAuthenticated"
        data-testid="stores-refresh"
        @click="loadDirectory()"
      />
      <span class="text-xs text-slate-500" data-testid="stores-count">{{ rows.length }}</span>
    </div>

    <p v-if="failure" data-testid="stores-directory-error" class="text-xs text-rose-600">
      {{ t('data.state.error.body') }}
    </p>

    <p
      v-if="rows.length === 0"
      data-testid="stores-empty"
      class="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-6 text-sm text-slate-600"
    >
      {{ t('stores.empty') }}
    </p>

    <ul v-else class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200" data-testid="stores-list">
      <li v-for="store in rows" :key="store.id" class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div class="min-w-0">
          <p class="truncate text-sm font-medium text-slate-900">{{ store.name }}</p>
          <p class="truncate font-mono text-[11px] text-slate-400" dir="ltr">{{ store.slug ?? store.id }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <Tag v-if="store.id === activeStoreId" :value="t('stores.active')" severity="success" data-testid="store-active-tag" />
          <Button
            v-else
            :label="t('stores.switch')"
            size="small"
            severity="secondary"
            :data-testid="`store-activate-${store.id}`"
            @click="activate(store.id)"
          />
        </div>
      </li>
    </ul>

    <p class="max-w-3xl text-xs leading-6 text-slate-500" data-testid="stores-scope-note">
      {{ t('stores.scopeNote') }}
    </p>
  </div>
</template>
