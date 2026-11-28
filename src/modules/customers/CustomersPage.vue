<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <div>
    <PageHeader :title="t('page.customers.title')" :description="t('page.customers.description')" />
    <ModulePlaceholder icon="pi pi-users" empty-body-key="empty.customers" />
  </div>
</template>
