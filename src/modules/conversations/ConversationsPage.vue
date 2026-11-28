<script setup lang="ts">
import PageHeader from '@/components/ui/PageHeader.vue'
import ModulePlaceholder from '@/components/ui/ModulePlaceholder.vue'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
</script>

<template>
  <div>
    <PageHeader
      :title="t('page.conversations.title')"
      :description="t('page.conversations.description')"
    />
    <ModulePlaceholder icon="pi pi-comments" empty-body-key="empty.conversations" />
  </div>
</template>
