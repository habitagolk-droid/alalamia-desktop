import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { useSessionStore } from '@/stores/session'

export const TEST_STORE_ID = '01store'
export const TEST_TENANT_ID = '01tenant'
export const TEST_USER_ID = '01user'
export const TEST_PERMISSIONS = [
  'conversations.read',
  'conversations.reply',
  'conversations.assign',
  'customers.read',
  'notifications.read',
  'orders.read',
  'products.read',
  'members.read',
  'reports.read',
] as const

/** Seeds an authenticated session so a page can be mounted without the router guard. */
export function seedSession(pinia: Pinia = createPinia(), permissions: readonly string[] = TEST_PERMISSIONS): Pinia {
  setActivePinia(pinia)
  const session = useSessionStore()
  session.grants = {
    user: { id: TEST_USER_ID, name: 'Local Agent', email: 'agent@example.invalid', username: 'local.agent' },
    channel: 'business',
    permissions: [...permissions],
    roles: [
      { role: 'store-manager', name: 'مدير المتجر', scope_type: 'store', scope_key: TEST_STORE_ID },
    ],
    tenants: [{ id: TEST_TENANT_ID, name: 'Tenant', slug: 'tenant' }],
    stores: [{ id: TEST_STORE_ID, tenant_id: TEST_TENANT_ID, name: 'Store', slug: 'store' }],
  }
  session.establish({ subject: TEST_USER_ID, permissions: [...permissions], expiresAt: null })
  session.setActiveStore(TEST_STORE_ID)
  return pinia
}
