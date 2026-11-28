<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { useOrdersResource, type OrdersReader } from './useOrdersResource'

const props = defineProps<{ reader?: OrdersReader }>()

const { t } = useI18n()
const { state, refresh } = useOrdersResource(props.reader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.orders.title')"
    :description="t('page.orders.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :empty-description="t('empty.orders')"
    @refresh="refresh"
  />
</template>
