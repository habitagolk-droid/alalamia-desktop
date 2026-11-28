<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <div>
    <PageHeader
      :title="t('page.marketing.title')"
      :description="t('page.marketing.description')"
    />
    <ModulePlaceholder icon="pi pi-megaphone" empty-body-key="empty.marketing" />
  </div>
</template>
