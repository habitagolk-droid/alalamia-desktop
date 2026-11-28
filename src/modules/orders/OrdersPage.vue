<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { createProductionOrdersReader, useOrdersResource, type OrdersReader } from './useOrdersResource'

const props = defineProps<{ reader?: OrdersReader }>()

const { t } = useI18n()
const productionReader = createProductionOrdersReader()
const { state, isFetching, refresh } = useOrdersResource(() => props.reader ?? productionReader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.orders.title')"
    :description="t('page.orders.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :busy="isFetching && state.status !== 'loading'"
    :empty-description="t('empty.orders')"
    @refresh="refresh"
  />
</template>
