<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { createProductionProductsReader, useProductsResource, type ProductsReader } from './useProductsResource'

const props = defineProps<{ reader?: ProductsReader }>()

const { t } = useI18n()
const productionReader = createProductionProductsReader()
const { state, isFetching, refresh } = useProductsResource(() => props.reader ?? productionReader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.products.title')"
    :description="t('page.products.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :busy="isFetching && state.status !== 'loading'"
    :empty-description="t('empty.products')"
    @refresh="refresh"
  />
</template>
