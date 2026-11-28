<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <div>
    <PageHeader :title="t('page.orders.title')" :description="t('page.orders.description')" />
    <ModulePlaceholder icon="pi pi-shopping-bag" empty-body-key="empty.orders" />
  </div>
</template>
