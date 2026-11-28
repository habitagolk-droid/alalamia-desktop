<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { useCustomersResource, type CustomersReader } from './useCustomersResource'

const props = defineProps<{ reader?: CustomersReader }>()

const { t } = useI18n()
const { state, refresh } = useCustomersResource(props.reader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.customers.title')"
    :description="t('page.customers.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :empty-description="t('empty.customers')"
    @refresh="refresh"
  />
</template>
