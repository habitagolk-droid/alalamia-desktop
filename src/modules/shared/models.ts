import { nullableText, text } from '@/api/envelope'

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
  return {
    id: text(record.id),
    name: text(record.name),
    email: nullableText(record.email),
  }
}
