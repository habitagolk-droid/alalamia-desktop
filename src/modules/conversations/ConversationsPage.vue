<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
const modules = ['conversations'] as const
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="t('page.conversations.title')"
      :description="t('page.conversations.description')"
    />
    <ModulePlaceholder icon="pi pi-comments" empty-body-key="empty.conversations" />
    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
