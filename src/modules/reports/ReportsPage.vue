<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import ReportRangeFilter from '@/components/operations/ReportRangeFilter.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
const modules = ['reports'] as const
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('page.reports.title')" :description="t('page.reports.description')" />
    <ReportRangeFilter />
    <ModulePlaceholder icon="pi pi-chart-bar" empty-body-key="empty.reports" />
    <OperationsReadinessPanel :modules="modules" />
  </div>
</template>
