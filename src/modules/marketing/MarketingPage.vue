<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import CampaignSendPolicy from '@/components/operations/CampaignSendPolicy.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
const modules = ['marketing'] as const
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="t('page.marketing.title')"
      :description="t('page.marketing.description')"
    />
    <ModulePlaceholder icon="pi pi-megaphone" empty-body-key="empty.marketing" />
    <CampaignSendPolicy />
    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
