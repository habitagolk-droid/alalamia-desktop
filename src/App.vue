<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import ErpLayout from '@/layouts/ErpLayout.vue'

const route = useRoute()
/** Login renders outside the ERP shell: no sidebar or topbar before a session exists. */
const bare = computed(() => route.meta.public === true)
</script>

<template>
  <RouterView v-if="bare" />
  <ErpLayout v-else>
    <RouterView />
  </ErpLayout>
</template>
