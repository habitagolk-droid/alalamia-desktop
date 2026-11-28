<script setup lang="ts">
import { computed, useId } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import { getModuleReadiness } from '@/operations/contracts'
import { useOperationsI18n, type OperationsMessageKey } from '@/operations/i18n'

const { t } = useOperationsI18n()
const readiness = computed(() => getModuleReadiness('marketing'))
const gatesHeadingId = useId()

const GATES: readonly { readonly labelKey: OperationsMessageKey; readonly icon: string }[] = [
  { labelKey: 'campaign.gate.approval', icon: 'pi pi-user-edit' },
  { labelKey: 'campaign.gate.production', icon: 'pi pi-server' },
  { labelKey: 'campaign.gate.contract', icon: 'pi pi-file-check' },
  { labelKey: 'campaign.gate.channel', icon: 'pi pi-send' },
  { labelKey: 'campaign.gate.audience', icon: 'pi pi-users' },
  { labelKey: 'campaign.gate.schedule', icon: 'pi pi-calendar' },
]
</script>

<template>
  <Card data-testid="campaign-policy">
    <template #title>
      <span class="text-base font-semibold">{{ t('campaign.policy.title') }}</span>
    </template>
    <template #content>
      <p class="text-sm leading-6 text-slate-600">{{ t('campaign.policy.body') }}</p>

      <div class="mt-4 flex flex-wrap items-center gap-3">
        <Tag
          data-testid="campaign-policy-state"
          :value="t(readiness.contractsReady ? 'readiness.contractsRegistered' : 'readiness.blocked')"
          :severity="readiness.contractsReady ? 'success' : 'warn'"
        />
        <p data-testid="campaign-policy-blocked" class="text-xs leading-5 text-slate-500">
          {{
            readiness.contractsReady
              ? t('campaign.policy.ready')
              : t('campaign.policy.blocked', { count: readiness.missingRequired.length })
          }}
        </p>
      </div>

      <p :id="gatesHeadingId" class="mt-4 text-xs font-medium text-slate-500">
        {{ t('campaign.policy.gatesLabel') }}
      </p>
      <ul
        data-testid="campaign-gates"
        :aria-labelledby="gatesHeadingId"
        class="mt-2 grid gap-2 sm:grid-cols-2"
      >
        <li
          v-for="gate in GATES"
          :key="gate.labelKey"
          data-testid="campaign-gate"
          class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
        >
          <i :class="gate.icon" aria-hidden="true" />
          <span>{{ t(gate.labelKey) }}</span>
        </li>
      </ul>

      <p data-testid="campaign-policy-no-send" class="mt-4 text-xs leading-5 text-slate-500">
        {{ t('campaign.policy.noSend') }}
      </p>
    </template>
  </Card>
</template>
