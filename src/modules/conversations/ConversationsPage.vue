<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Dialog from 'primevue/dialog'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import PageHeader from '@/components/ui/PageHeader.vue'
import ResourceSection from '@/components/data/ResourceSection.vue'
import OperationsReadinessPanel from '@/components/operations/OperationsReadinessPanel.vue'
import { domainServices } from '@/api'
import { parseDataEnvelope, parseListEnvelope } from '@/api/envelope'
import { useI18n } from '@/composables/useI18n'
import type { ConversationQuery } from '@/queries/useConversations'
import { useConversationsResource } from '@/queries/useConversations'
import {
  toConversationMessageRow,
  toConversationRow,
  toMemberRow,
  type ConversationDetail,
  type MemberRow,
} from '@/modules/shared/models'
import { useSessionStore } from '@/stores/session'
import {
  createProductionConversationActions,
  type ConversationActions,
} from './actions'

const props = defineProps<{
  reader?: (storeId: string, query: ConversationQuery) => Promise<unknown>
  detailReader?: (storeId: string, conversationId: string) => Promise<unknown>
  actions?: ConversationActions
}>()

const productionActions = createProductionConversationActions()
const writeActions = (): ConversationActions => props.actions ?? productionActions

const { t } = useI18n()
const session = useSessionStore()
const storeId = computed(() => session.activeStore?.id ?? null)
const status = ref<string>('')
const search = ref('')
const selectedId = ref<string | null>(null)
const detail = ref<ConversationDetail | null>(null)
const detailFailure = ref<string | null>(null)
const actionFailure = ref<string | null>(null)
const busy = ref(false)
const reply = ref('')
const members = ref<MemberRow[]>([])
const assignee = ref<string | null>(null)
const confirmCloseOpen = ref(false)
const priorities = ['low', 'normal', 'high', 'urgent'] as const

const defaultReader = (store: string, query: ConversationQuery) =>
  domainServices.conversations.list<unknown>({ storeId: store, query: { ...query } })

const { state, isFetching, refresh } = useConversationsResource(
  storeId,
  () => ({ status: status.value || undefined, search: search.value || undefined }),
  props.reader ?? defaultReader,
)

const list = computed(() => {
  if (!state.value.data) return null
  try {
    return parseListEnvelope(state.value.data, toConversationRow)
  } catch {
    return null
  }
})
const rows = computed(() => list.value?.items ?? [])
const total = computed(() => list.value?.meta.total ?? 0)

async function loadDetail(id: string): Promise<void> {
  if (storeId.value === null) return
  selectedId.value = id
  detailFailure.value = null
  try {
    const body = props.detailReader
      ? await props.detailReader(storeId.value, id)
      : await domainServices.conversations.detail<unknown>(id, { storeId: storeId.value })
    const found = parseDataEnvelope(body, (record) => {
      const base = toConversationRow(record)
      const messages = Array.isArray(record.messages) ? record.messages : []
      return {
        ...base,
        messages: messages.map((message) =>
          toConversationMessageRow(message as Record<string, unknown>),
        ),
      } satisfies ConversationDetail
    })
    detail.value = found
    assignee.value = found.assignedUserId
  } catch (error) {
    detail.value = null
    detailFailure.value = error instanceof Error ? error.message : 'detail_failed'
  }
}

async function loadMembers(): Promise<void> {
  if (storeId.value === null) return
  try {
    const body = await domainServices.directory.members<unknown>(storeId.value)
    members.value = [...parseListEnvelope(body, toMemberRow).items]
  } catch {
    members.value = []
  }
}

async function run(action: () => Promise<unknown>): Promise<void> {
  if (storeId.value === null || selectedId.value === null) return
  busy.value = true
  actionFailure.value = null
  try {
    await action()
    await loadDetail(selectedId.value)
    refresh()
  } catch (error) {
    actionFailure.value = error instanceof Error ? error.message : 'action_failed'
  } finally {
    busy.value = false
  }
}

async function sendReply(): Promise<void> {
  const body = reply.value.trim()
  const id = selectedId.value
  if (body.length === 0 || id === null || storeId.value === null) return
  await run(async () => {
    await writeActions().reply(storeId.value as string, id, body)
    reply.value = ''
  })
}

async function assignTo(userId: string): Promise<void> {
  const id = selectedId.value
  if (id === null || storeId.value === null) return
  await run(() => writeActions().assign(storeId.value as string, id, userId))
}

async function closeConversation(): Promise<void> {
  const id = selectedId.value
  if (id === null || storeId.value === null) return
  confirmCloseOpen.value = false
  await run(() => writeActions().close(storeId.value as string, id))
}

async function reopenConversation(): Promise<void> {
  const id = selectedId.value
  if (id === null || storeId.value === null) return
  await run(() => writeActions().reopen(storeId.value as string, id))
}

async function changePriority(priority: string): Promise<void> {
  const id = selectedId.value
  if (id === null || storeId.value === null || detail.value?.priority === priority) return
  await run(() => writeActions().setPriority(storeId.value as string, id, priority))
}

watch(storeId, () => {
  selectedId.value = null
  detail.value = null
  members.value = []
  if (storeId.value !== null) void loadMembers()
}, { immediate: true })

const canReply = computed(() => session.can('conversations.reply'))
const canAssign = computed(() => session.can('conversations.assign'))
</script>

<template>
  <div class="space-y-4">
    <PageHeader
      :title="t('page.conversations.title')"
      :description="t('page.conversations.description')"
    />

    <div class="flex flex-wrap items-center gap-2">
      <InputText
        v-model="search"
        :placeholder="t('data.toolbar.search')"
        data-testid="conversation-search"
        class="w-56"
        :disabled="storeId === null"
        @keyup.enter="refresh()"
      />
      <Select
        v-model="status"
        :options="['', 'open', 'pending', 'assigned', 'closed']"
        data-testid="conversation-status"
        class="w-40"
        :disabled="storeId === null"
        @change="refresh()"
      />
      <Button
        :label="t('data.toolbar.refresh')"
        icon="pi pi-refresh"
        severity="secondary"
        :loading="isFetching"
        :disabled="storeId === null"
        data-testid="conversation-refresh"
        @click="refresh()"
      />
      <span class="text-xs text-slate-500" data-testid="conversation-count">
        {{ rows.length }} / {{ total }}
      </span>
    </div>

    <ResourceSection
      :status="storeId === null ? 'auth' : state.status"
      :failure="state.failure"
      :empty-description="t('empty.conversations')"
      @retry="refresh()"
    >
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul data-testid="conversation-list" class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
          <li v-for="row in rows" :key="row.id">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-slate-50"
              :class="selectedId === row.id ? 'bg-brand-50' : 'bg-white'"
              :data-testid="`conversation-${row.id}`"
              @click="loadDetail(row.id)"
            >
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium text-slate-900">
                  {{ row.customerName ?? row.customerRef }}
                </span>
                <span class="block truncate text-xs text-slate-500">
                  {{ row.channel }} · {{ row.lastMessageAt ?? '—' }}
                </span>
              </span>
              <span class="flex shrink-0 items-center gap-2">
                <Tag :value="row.priority" severity="secondary" />
                <Tag :value="row.status" />
              </span>
            </button>
          </li>
        </ul>

        <aside class="rounded-2xl border border-slate-200 bg-white p-4" data-testid="conversation-detail">
          <p v-if="detailFailure" class="text-sm text-rose-600">{{ t('conversations.detail.failed') }}</p>
          <p v-else-if="detail === null" class="text-sm text-slate-500">
            {{ t('conversations.detail.empty') }}
          </p>
          <template v-else>
            <h2 class="text-sm font-semibold text-slate-900" data-testid="detail-title">
              {{ detail.customerName ?? detail.customerRef }}
            </h2>
            <p class="mt-1 text-xs text-slate-500">
              {{ detail.channel }} · {{ detail.status }} · {{ detail.priority }}
            </p>

            <ol class="app-scrollbar mt-4 max-h-72 space-y-3 overflow-y-auto pe-1" data-testid="detail-messages">
              <li
                v-for="message in detail.messages"
                :key="message.id"
                class="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2"
                :data-testid="`message-${message.authorType}`"
              >
                <p class="text-[11px] font-medium text-slate-500">
                  {{ message.authorType }}<span v-if="message.visibility === 'internal'"> · internal</span>
                </p>
                <p class="mt-1 whitespace-pre-wrap text-sm text-slate-800">{{ message.body }}</p>
              </li>
            </ol>

            <p v-if="actionFailure" class="mt-3 text-xs text-rose-600" data-testid="action-error">
              {{ t('conversations.action.failed') }}
            </p>

            <div v-if="canAssign" class="mt-4 flex items-center gap-2">
              <Select
                v-model="assignee"
                :options="members"
                option-label="name"
                option-value="id"
                :placeholder="t('conversations.assign.placeholder')"
                data-testid="assignee"
                class="w-full"
              />
              <Button
                icon="pi pi-user-plus"
                severity="secondary"
                :disabled="!assignee || busy"
                :aria-label="t('conversations.assign.action')"
                data-testid="assign-action"
                @click="assignee && assignTo(assignee)"
              />
            </div>

            <div v-if="canAssign" class="mt-3 flex items-center gap-2" data-testid="priority-row">
              <span class="text-xs text-slate-500">{{ t('conversations.priority.label') }}</span>
              <Select
                :model-value="detail.priority"
                :options="[...priorities]"
                data-testid="priority-select"
                class="w-36"
                :disabled="busy"
                @update:model-value="(value) => typeof value === 'string' && changePriority(value)"
              />
            </div>

            <div v-if="detail.status === 'closed'" class="mt-3">
              <Button
                :label="t('conversations.reopen.action')"
                icon="pi pi-replay"
                severity="secondary"
                size="small"
                :loading="busy"
                data-testid="reopen-action"
                @click="reopenConversation()"
              />
            </div>

            <template v-if="canReply && detail.status !== 'closed'">
              <Textarea
                v-model="reply"
                :placeholder="t('conversations.reply.placeholder')"
                data-testid="reply-body"
                rows="3"
                class="mt-3 w-full"
              />
              <div class="mt-2 flex items-center justify-between">
                <Button
                  :label="t('conversations.reply.action')"
                  icon="pi pi-send"
                  :loading="busy"
                  :disabled="reply.trim().length === 0"
                  data-testid="reply-action"
                  @click="sendReply()"
                />
                <Button
                  :label="t('conversations.close.action')"
                  severity="danger"
                  text
                  :loading="busy"
                  data-testid="close-action"
                  @click="confirmCloseOpen = true"
                />
              </div>
            </template>
          </template>
        </aside>
      </div>
    </ResourceSection>

    <Dialog
      v-model:visible="confirmCloseOpen"
      modal
      :header="t('conversations.confirm.close.title')"
      :style="{ width: '24rem' }"
      data-testid="close-confirm"
    >
      <p class="text-sm text-slate-600">{{ t('conversations.confirm.close.body') }}</p>
      <div class="mt-4 flex justify-end gap-2">
        <Button
          :label="t('common.cancel')"
          severity="secondary"
          text
          data-testid="close-cancel"
          @click="confirmCloseOpen = false"
        />
        <Button
          :label="t('common.confirm')"
          severity="danger"
          data-testid="close-confirm-action"
          @click="closeConversation()"
        />
      </div>
    </Dialog>

    <OperationsReadinessPanel :modules="['conversations']" />
  </div>
</template>
