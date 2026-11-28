<script setup lang="ts">
import { alignClass, type DataColumn } from './types'

withDefaults(
  defineProps<{
    columns: readonly DataColumn[]
    rows: readonly unknown[]
    caption?: string
  }>(),
  { caption: '' },
)
</script>

<template>
  <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
    <table data-testid="data-table" class="min-w-full text-sm">
      <caption v-if="caption" class="sr-only">{{ caption }}</caption>
      <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :data-column="column.key"
            :class="['px-4 py-2 font-medium', alignClass(column.align), column.className]"
          >
            {{ column.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="index" class="border-t border-slate-100 hover:bg-slate-50/60">
          <td
            v-for="column in columns"
            :key="column.key"
            :class="['px-4 py-2 text-slate-700', alignClass(column.align), column.className]"
          >
            <slot name="cell" :column="column" :row="row" :index="index" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
