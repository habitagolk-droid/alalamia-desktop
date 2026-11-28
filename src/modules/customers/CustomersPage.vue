<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { createProductionCustomersReader, useCustomersResource, type CustomersReader } from './useCustomersResource'

const props = defineProps<{ reader?: CustomersReader }>()

const { t } = useI18n()
const productionReader = createProductionCustomersReader()
const { state, isFetching, refresh } = useCustomersResource(() => props.reader ?? productionReader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.customers.title')"
    :description="t('page.customers.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :busy="isFetching && state.status !== 'loading'"
    :empty-description="t('empty.customers')"
    @refresh="refresh"
  />
</template>
