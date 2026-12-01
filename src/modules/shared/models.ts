import { counter, integer, nullableText, text } from '@/api/envelope'

export interface CustomerRow {
  id: string
  name: string
  phone: string | null
  email: string | null
  status: string
  createdAt: string | null
}

export interface OrderRow {
  id: string
  number: string
  status: string
  currency: string
  total: string
  placedAt: string | null
}

export interface ProductRow {
  id: string
  sku: string
  name: string
  price: string
  currency: string
  status: string
}

export interface ConversationRow {
  id: string
  channel: string
  customerRef: string
  customerName: string | null
  status: string
  priority: string
  assignedUserId: string | null
  lastMessageAt: string | null
}

export interface ConversationMessageRow {
  id: string
  authorType: string
  authorUserId: string | null
  body: string
  visibility: string
  createdAt: string | null
}

export interface ConversationDetail extends ConversationRow {
  messages: readonly ConversationMessageRow[]
}

export interface NotificationRow {
  id: string
  subject: string
  channel: string
  status: string
  dispatchedAt: string | null
}

export interface MemberRow {
  id: string
  name: string
  email: string | null
  roles: readonly string[]
}

export function toCustomerRow(record: Record<string, unknown>): CustomerRow {
  return {
    id: text(record.id),
    name: text(record.name),
    phone: nullableText(record.phone),
    email: nullableText(record.email),
    status: text(record.status),
    createdAt: nullableText(record.created_at),
  }
}

export function toOrderRow(record: Record<string, unknown>): OrderRow {
  return {
    id: text(record.id),
    number: text(record.number),
    status: text(record.status),
    currency: text(record.currency),
    total: text(record.total),
    placedAt: nullableText(record.placed_at),
  }
}

export function toProductRow(record: Record<string, unknown>): ProductRow {
  return {
    id: text(record.id),
    sku: text(record.sku),
    name: text(record.name),
    price: text(record.price),
    currency: text(record.currency),
    status: text(record.status),
  }
}

export function toConversationRow(record: Record<string, unknown>): ConversationRow {
  return {
    id: text(record.id),
    channel: text(record.channel),
    customerRef: text(record.customer_ref),
    customerName: nullableText(record.customer_name),
    status: text(record.status),
    priority: text(record.priority),
    assignedUserId: nullableText(record.assigned_user_id),
    lastMessageAt: nullableText(record.last_message_at),
  }
}

export function toConversationMessageRow(record: Record<string, unknown>): ConversationMessageRow {
  return {
    id: text(record.id),
    authorType: text(record.author_type),
    authorUserId: nullableText(record.author_user_id),
    body: text(record.body),
    visibility: text(record.visibility) || 'public',
    createdAt: nullableText(record.created_at),
  }
}

export function toNotificationRow(record: Record<string, unknown>): NotificationRow {
  return {
    id: text(record.id),
    subject: text(record.subject),
    channel: text(record.channel),
    status: text(record.status),
    dispatchedAt: nullableText(record.dispatched_at),
  }
}

export function toMemberRow(record: Record<string, unknown>): MemberRow {
  const roles = Array.isArray(record.roles)
    ? record.roles
        .map((entry) => (typeof entry === 'object' && entry !== null ? text((entry as Record<string, unknown>).name) : text(entry)))
        .filter((name) => name.length > 0)
    : []
  return {
    id: text(record.id),
    name: text(record.name),
    email: nullableText(record.email),
    roles,
  }
}

export interface CustomerConsent {
  channel: string
  status: string
  updatedAt: string | null
}

export interface CustomerGroupRef {
  id: string
  name: string
}

export interface CustomerConversationRef {
  id: string
  status: string
  channel: string
  lastMessageAt: string | null
}

export interface CustomerDetail extends CustomerRow {
  notes: string | null
  consents: readonly CustomerConsent[]
  groups: readonly CustomerGroupRef[]
  conversations: readonly CustomerConversationRef[]
}

export function toCustomerDetail(record: Record<string, unknown>): CustomerDetail {
  const list = (key: string): readonly Record<string, unknown>[] =>
    Array.isArray(record[key])
      ? (record[key] as unknown[]).filter(
          (entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null,
        )
      : []
  return {
    ...toCustomerRow(record),
    notes: nullableText(record.notes),
    consents: list('consents').map((entry) => ({
      channel: text(entry.channel),
      status: text(entry.status),
      updatedAt: nullableText(entry.updated_at),
    })),
    groups: list('groups').map((entry) => ({ id: text(entry.id), name: text(entry.name) })),
    conversations: list('conversations').map((entry) => ({
      id: text(entry.id),
      status: text(entry.status),
      channel: text(entry.channel),
      lastMessageAt: nullableText(entry.last_message_at),
    })),
  }
}

export interface OrderLine {
  id: string
  name: string
  quantity: number
  unitPrice: string
  lineTotal: string
}

export interface OrderDetail extends OrderRow {
  customerId: string | null
  notes: string | null
  items: readonly OrderLine[]
}

export function toOrderDetail(record: Record<string, unknown>): OrderDetail {
  const items = Array.isArray(record.items)
    ? (record.items as unknown[])
        .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
        .map((entry) => ({
          id: text(entry.id),
          name: text(entry.name),
          quantity: integer(entry.quantity) ?? 0,
          unitPrice: text(entry.unit_price),
          lineTotal: text(entry.line_total),
        }))
    : []
  return {
    ...toOrderRow(record),
    customerId: nullableText(record.customer_id),
    notes: nullableText(record.notes),
    items,
  }
}

export interface NotificationDetail extends NotificationRow {
  body: string | null
  campaignId: string | null
  deliveriesCount: number
}

export function toNotificationDetail(record: Record<string, unknown>): NotificationDetail {
  return {
    ...toNotificationRow(record),
    body: nullableText(record.body),
    campaignId: nullableText(record.campaign_id),
    deliveriesCount: counter(record.deliveries_count),
  }
}

export interface StaffActivity {
  userId: string
  name: string
  conversations: number
  closed: number
}

export interface StoreSummary {
  rangeFrom: string | null
  rangeTo: string | null
  generatedAt: string | null
  customers: number
  customersActive: number
  conversations: number
  openNow: number
  messages: number
  orders: number
  notifications: number
  averageFirstResponseSeconds: number | null
  staff: readonly StaffActivity[]
}

/**
 * Reads the store summary exactly as `StoreReportsController::summary` shapes it. Missing
 * sections become zero so a partial rollout still renders; nothing is inferred.
 */
export function toStoreSummary(record: Record<string, unknown>): StoreSummary {
  const sections = typeof record.sections === 'object' && record.sections !== null ? (record.sections as Record<string, unknown>) : {}
  const section = (key: string): Record<string, unknown> =>
    typeof sections[key] === 'object' && sections[key] !== null ? (sections[key] as Record<string, unknown>) : {}
  const range = typeof record.range === 'object' && record.range !== null ? (record.range as Record<string, unknown>) : {}
  const service = typeof record.service === 'object' && record.service !== null ? (record.service as Record<string, unknown>) : {}
  const staff = Array.isArray(record.staff)
    ? (record.staff as unknown[])
        .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
        .map((entry) => ({
          userId: text(entry.user_id),
          name: text(entry.name),
          conversations: counter(entry.conversations),
          closed: counter(entry.closed),
        }))
    : []
  return {
    rangeFrom: nullableText(range.from),
    rangeTo: nullableText(range.to),
    generatedAt: nullableText(record.generated_at),
    customers: counter(section('customers').count),
    customersActive: counter(section('customers').active_now),
    conversations: counter(section('conversations').count),
    openNow: counter(section('conversations').open_now),
    messages: counter(section('messages').count),
    orders: counter(section('orders').count),
    notifications: counter(section('notifications').count),
    averageFirstResponseSeconds: integer(service.average_first_response_seconds),
    staff,
  }
}

export interface DeviceRow {
  id: string
  displayName: string
  status: string
  tenantId: string
  applications: number
  createdAt: string | null
}

export interface DeviceDetail {
  id: string
  displayName: string
  status: string
  tenantId: string
  applications: readonly { key: string; platform: string; architecture: string; status: string }[]
  authorizations: readonly { id: string; status: string; expiresAt: string | null }[]
}

export interface AuditRow {
  id: string
  sequence: number
  action: string
  outcome: string
  actor: string
  scope: string
  createdAt: string | null
}

export function toDeviceRow(record: Record<string, unknown>): DeviceRow {
  const applications = Array.isArray(record.applications) ? record.applications : []
  return {
    id: text(record.id),
    displayName: text(record.display_name),
    status: text(record.status),
    tenantId: text(record.tenant_id),
    applications: applications.length,
    createdAt: nullableText(record.created_at),
  }
}

export function toDeviceDetail(record: Record<string, unknown>): DeviceDetail {
  const applications = Array.isArray(record.applications) ? record.applications : []
  const authorizations = Array.isArray(record.authorizations) ? record.authorizations : []
  const asRecord = (entry: unknown): Record<string, unknown> =>
    typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>) : {}

  return {
    id: text(record.id),
    displayName: text(record.display_name),
    status: text(record.status),
    tenantId: text(record.tenant_id),
    applications: applications.map(asRecord).map((application) => ({
      key: text(application.application_key),
      platform: text(application.platform),
      architecture: text(application.architecture),
      status: text(application.status),
    })),
    authorizations: authorizations.map(asRecord).map((authorization) => ({
      id: text(authorization.id),
      status: text(authorization.status),
      expiresAt: nullableText(authorization.expires_at),
    })),
  }
}

export function toAuditRow(record: Record<string, unknown>): AuditRow {
  const actorType = text(record.actor_type)
  const actorId = nullableText(record.actor_id)
  return {
    id: text(record.id),
    sequence: integer(record.sequence) ?? 0,
    action: text(record.action),
    outcome: text(record.outcome),
    actor: actorId === null ? actorType : `${actorType}:${actorId}`,
    scope: `${text(record.scope_type)}:${text(record.scope_key)}`,
    createdAt: nullableText(record.created_at),
  }
}
