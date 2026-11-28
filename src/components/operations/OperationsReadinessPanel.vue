<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import { getAllReadiness, type ModuleReadiness } from '@/operations/contracts'
import { operationsModuleLabelKey, useOperationsI18n } from '@/operations/i18n'
import type { OperationsModuleKey } from '@/operations/types'

const props = defineProps<{
  modules: readonly OperationsModuleKey[]
}>()

const { t } = useOperationsI18n()
const readiness = computed(() => getAllReadiness(props.modules))

interface RequiredCount {
  readonly registered: number
  readonly total: number
}

function countRequired(entry: ModuleReadiness): RequiredCount {
  const required = entry.requirements.filter((requirement) => requirement.required)
  return {
    registered: required.filter((requirement) => requirement.registered).length,
    total: required.length,
  }
}

const totals = computed<RequiredCount>(() =>
  readiness.value.reduce(
    (sum, entry) => {
      const count = countRequired(entry)
      return { registered: sum.registered + count.registered, total: sum.total + count.total }
    },
    { registered: 0, total: 0 },
  ),
)

const progressPercent = computed(() =>
  totals.value.total === 0 ? 0 : Math.round((totals.value.registered / totals.value.total) * 100),
)
</script>

<template>
  <Card data-testid="operations-readiness">
    <template #title>
      <span class="text-base font-semibold">{{ t('readiness.sectionTitle') }}</span>
    </template>
    <template #content>
      <p class="text-sm leading-6 text-slate-600">{{ t('readiness.explainer') }}</p>

      <div data-testid="readiness-overall" class="mt-4">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-medium text-slate-800">
            {{ t('readiness.overallSummary', { registered: totals.registered, total: totals.total }) }}
          </p>
          <span class="font-mono text-xs text-slate-500" dir="ltr">
            {{ totals.registered }}/{{ totals.total }}
          </span>
        </div>
        <div
          class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          :aria-label="t('readiness.progressLabel')"
          aria-valuemin="0"
          :aria-valuemax="totals.total"
          :aria-valuenow="totals.registered"
        >
          <div
            class="h-full rounded-full bg-brand-600 transition-[width] duration-300"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>

      <section
        v-for="entry in readiness"
        :key="entry.module"
        :data-testid="`readiness-${entry.module}`"
        :aria-labelledby="`readiness-heading-${entry.module}`"
        class="mt-5 rounded-xl border border-slate-200 p-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3
            :id="`readiness-heading-${entry.module}`"
            class="text-sm font-semibold text-slate-900"
          >
            {{ t(operationsModuleLabelKey(entry.module)) }}
          </h3>
          <Tag
            :data-testid="`readiness-${entry.module}-state`"
            :value="t(entry.ready ? 'readiness.ready' : 'readiness.blocked')"
            :severity="entry.ready ? 'success' : 'warn'"
          />
        </div>

        <p
          :data-testid="`readiness-${entry.module}-count`"
          class="mt-1 text-xs leading-5 text-slate-500"
        >
          {{
            entry.ready
              ? t('readiness.allRegistered')
              : t('readiness.moduleSummary', {
                registered: countRequired(entry).registered,
                total: countRequired(entry).total,
              })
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
