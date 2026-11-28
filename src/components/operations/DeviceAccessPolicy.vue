<script setup lang="ts">
import { computed, useId } from 'vue'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import { getModuleReadiness } from '@/operations/contracts'
import { DOCUMENTED_DEVICE_ACTIONS, type DocumentedDeviceAction } from '@/operations/devicePolicy'
import { useOperationsI18n, type OperationsMessageKey } from '@/operations/i18n'

const { t } = useOperationsI18n()
const readiness = computed(() => getModuleReadiness('devices'))
const actionsHeadingId = useId()

const ACTION_LABELS: Readonly<Record<DocumentedDeviceAction, OperationsMessageKey>> = {
  list: 'op.devices.list',
  register: 'op.devices.register',
  authorize: 'op.devices.authorize',
  revoke: 'op.devices.revoke',
}

const ACTION_ICONS: Readonly<Record<DocumentedDeviceAction, string>> = {
  list: 'pi pi-list',
  register: 'pi pi-plus',
  authorize: 'pi pi-check-circle',
  revoke: 'pi pi-ban',
}
</script>

<template>
  <Card data-testid="device-policy">
    <template #title>
      <span class="text-base font-semibold">{{ t('device.policy.title') }}</span>
    </template>
    <template #content>
      <p class="text-sm leading-6 text-slate-600">{{ t('device.policy.body') }}</p>

      <div class="mt-4 flex flex-wrap items-center gap-3">
        <Tag
          data-testid="device-policy-state"
          :value="t(readiness.contractsReady ? 'readiness.contractsRegistered' : 'readiness.blocked')"
          :severity="readiness.contractsReady ? 'success' : 'warn'"
        />
        <p data-testid="device-policy-blocked" class="text-xs leading-5 text-slate-500">
          {{
            readiness.contractsReady
              ? t('device.policy.ready')
              : t('device.policy.blocked', { count: readiness.missingRequired.length })
          }}
        </p>
      </div>

      <p :id="actionsHeadingId" class="mt-4 text-xs font-medium text-slate-500">
        {{ t('device.policy.actionLabel') }}
      </p>
      <ul
        data-testid="device-actions"
        :aria-labelledby="actionsHeadingId"
        class="mt-2 grid gap-2 sm:grid-cols-2"
      >
        <li
          v-for="action in DOCUMENTED_DEVICE_ACTIONS"
          :key="action"
          :data-testid="`device-action-${action}`"
          class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
        >
          <i :class="ACTION_ICONS[action]" aria-hidden="true" />
          <span>{{ t(ACTION_LABELS[action]) }}</span>
        </li>
      </ul>

      <p data-testid="device-policy-remote" class="mt-4 text-xs leading-5 text-slate-500">
        {{ t('device.policy.remote') }}
      </p>
    </template>
  </Card>
</template>
