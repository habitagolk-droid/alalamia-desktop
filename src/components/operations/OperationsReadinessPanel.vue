<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import { getAllReadiness } from '@/operations/contracts'
import { operationsModuleLabelKey, useOperationsI18n } from '@/operations/i18n'
import type { OperationsModuleKey } from '@/operations/types'

const props = defineProps<{
  modules: readonly OperationsModuleKey[]
}>()

const { t } = useOperationsI18n()
const readiness = computed(() => getAllReadiness(props.modules))
</script>

<template>
  <Card data-testid="operations-readiness">
    <template #title>
      <span class="text-base font-semibold">{{ t('readiness.sectionTitle') }}</span>
    </template>
    <template #content>
      <p class="text-sm leading-6 text-slate-600">{{ t('readiness.explainer') }}</p>

      <section
        v-for="entry in readiness"
        :key="entry.module"
        :data-testid="`readiness-${entry.module}`"
        class="mt-5 rounded-xl border border-slate-200 p-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-900">
            {{ t(operationsModuleLabelKey(entry.module)) }}
          </h3>
          <Tag
            :data-testid="`readiness-${entry.module}-state`"
            :value="t(entry.ready ? 'readiness.ready' : 'readiness.blocked')"
            :severity="entry.ready ? 'success' : 'warn'"
          />
        </div>

        <p
          :data-testid="`readiness-${entry.module}-summary`"
          class="mt-1 text-xs leading-5 text-slate-500"
        >
          {{
            entry.ready
              ? t('readiness.allRegistered')
              : t('readiness.missingSummary', { count: entry.missingRequired.length })
          }}
        </p>

        <ul class="mt-3 grid gap-2 sm:grid-cols-2">
          <li
            v-for="requirement in entry.requirements"
            :key="requirement.operation"
            data-testid="readiness-requirement"
            class="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
          >
            <span class="min-w-0 text-xs text-slate-700">
              {{ t(requirement.labelKey) }}
              <span v-if="!requirement.required" class="ms-1 text-slate-400">
                ({{ t('readiness.optional') }})
              </span>
            </span>
            <Tag
              :value="t(requirement.registered ? 'readiness.registered' : 'readiness.missing')"
              :severity="requirement.registered ? 'success' : 'secondary'"
              class="shrink-0"
            />
          </li>
        </ul>
      </section>

      <p class="mt-4 text-xs leading-5 text-slate-500">{{ t('readiness.handoffNote') }}</p>
    </template>
  </Card>
</template>
