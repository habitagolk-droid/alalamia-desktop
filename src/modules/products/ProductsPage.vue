<script setup lang="ts">
import ResourceWorkspace from '@/components/data/ResourceWorkspace.vue'
import { useI18n } from '@/composables/useI18n'
import { useProductsResource, type ProductsReader } from './useProductsResource'

const props = defineProps<{ reader?: ProductsReader }>()

const { t } = useI18n()
const { state, refresh } = useProductsResource(props.reader)
</script>

<template>
  <ResourceWorkspace
    :title="t('page.products.title')"
    :description="t('page.products.description')"
    :status="state.status"
    :failure="state.failure"
    :data="state.data"
    :empty-description="t('empty.products')"
    @refresh="refresh"
  />
</template>
