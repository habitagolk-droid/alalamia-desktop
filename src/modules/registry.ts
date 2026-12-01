import type { Component } from 'vue'
import type { MessageKey } from '@/locales'
import type { ModuleKey, NavigationGroupKey, ModuleAvailability } from '@/types/navigation'

/**
 * How far the backend actually supports a module. `supported` means every screen in the module
 * reads a documentated platform-core route; `partial` means the core read path works and some
 * actions are absent in the backend; `unsupported` means the module is listed for transparency
 * but opens a page that explains what is missing instead of inventing data.
 */
export type ModuleSupport = 'supported' | 'partial' | 'unsupported'

export interface ModuleDefinition {
  key: ModuleKey
  /** Route name, unique across the registry; also the route path name. */
  routeName: string
  path: string
  labelKey: MessageKey
  descriptionKey: MessageKey
  icon: string
  group: NavigationGroupKey
  /** Exact permission string from `/auth/me`. `null` means "any authenticated user". */
  permission: string | null
  support: ModuleSupport
  /** Shown on the page when the module is `partial` or `unsupported`. */
  supportNoteKey?: MessageKey
  /** Backend routes the module depends on, for the operations readiness panel. */
  backendRoutes: readonly string[]
  component: () => Promise<Component>
}

const page = {
  dashboard: () => import('@/modules/dashboard/DashboardPage.vue'),
  conversations: () => import('@/modules/conversations/ConversationsPage.vue'),
  customers: () => import('@/modules/customers/CustomersPage.vue'),
  orders: () => import('@/modules/orders/OrdersPage.vue'),
  products: () => import('@/modules/products/ProductsPage.vue'),
  stores: () => import('@/modules/stores/StoresPage.vue'),
  team: () => import('@/modules/team/TeamPage.vue'),
  marketing: () => import('@/modules/marketing/MarketingPage.vue'),
  reports: () => import('@/modules/reports/ReportsPage.vue'),
  devices: () => import('@/modules/devices/DevicesPage.vue'),
  audit: () => import('@/modules/audit/AuditPage.vue'),
  settings: () => import('@/modules/settings/SettingsPage.vue'),
} as const

/**
 * One registry for routing, navigation, permissions and backend support. A module that is added
 * here appears in the shell for exactly the sessions that hold its permission, and nowhere else.
 */
export const MODULES: readonly ModuleDefinition[] = [
  {
    key: 'dashboard',
    routeName: 'dashboard',
    path: '/',
    labelKey: 'nav.dashboard',
    descriptionKey: 'module.dashboard.description',
    icon: 'pi pi-th-large',
    group: 'operations',
    permission: null,
    support: 'supported',
    backendRoutes: ['GET /v1/business/stores/{store}/reports/summary'],
    component: page.dashboard,
  },
  {
    key: 'conversations',
    routeName: 'conversations',
    path: '/conversations',
    labelKey: 'nav.conversations',
    descriptionKey: 'module.conversations.description',
    icon: 'pi pi-comments',
    group: 'operations',
    permission: 'conversations.read',
    support: 'supported',
    backendRoutes: [
      'GET /v1/business/stores/{store}/conversations',
      'POST /v1/business/stores/{store}/conversations/{conversation}/messages',
      'POST /v1/business/stores/{store}/conversations/{conversation}/priority',
      'POST /v1/business/stores/{store}/conversations/{conversation}/close',
      'POST /v1/business/stores/{store}/conversations/{conversation}/reopen',
    ],
    component: page.conversations,
  },
  {
    key: 'customers',
    routeName: 'customers',
    path: '/customers',
    labelKey: 'nav.customers',
    descriptionKey: 'module.customers.description',
    icon: 'pi pi-users',
    group: 'operations',
    permission: 'customers.read',
    support: 'supported',
    backendRoutes: [
      'GET /v1/business/stores/{store}/customers',
      'GET /v1/business/stores/{store}/customers/{customer}',
      'GET /v1/business/stores/{store}/customers/{customer}/consents',
    ],
    component: page.customers,
  },
  {
    key: 'orders',
    routeName: 'orders',
    path: '/orders',
    labelKey: 'nav.orders',
    descriptionKey: 'module.orders.description',
    icon: 'pi pi-shopping-bag',
    group: 'operations',
    permission: 'orders.read',
    support: 'supported',
    backendRoutes: [
      'GET /v1/business/stores/{store}/orders',
      'GET /v1/business/stores/{store}/orders/{order}',
    ],
    component: page.orders,
  },
  {
    key: 'products',
    routeName: 'products',
    path: '/products',
    labelKey: 'nav.products',
    descriptionKey: 'module.products.description',
    icon: 'pi pi-box',
    group: 'operations',
    permission: 'products.read',
    support: 'partial',
    supportNoteKey: 'module.products.partial',
    backendRoutes: ['GET /v1/business/stores/{store}/products'],
    component: page.products,
  },
  {
    key: 'stores',
    routeName: 'stores',
    path: '/stores',
    labelKey: 'nav.stores',
    descriptionKey: 'module.stores.description',
    icon: 'pi pi-building',
    group: 'operations',
    permission: null,
    support: 'supported',
    backendRoutes: [
      'GET /v1/business/stores',
      'GET /v1/business/stores/{store}/integrations/status',
    ],
    component: page.stores,
  },
  {
    key: 'team',
    routeName: 'team',
    path: '/team',
    labelKey: 'nav.team',
    descriptionKey: 'module.team.description',
    icon: 'pi pi-id-card',
    group: 'operations',
    permission: 'members.read',
    support: 'supported',
    backendRoutes: ['GET /v1/business/stores/{store}/members'],
    component: page.team,
  },
  {
    key: 'marketing',
    routeName: 'marketing',
    path: '/marketing',
    labelKey: 'nav.marketing',
    descriptionKey: 'module.marketing.description',
    icon: 'pi pi-megaphone',
    group: 'growth',
    permission: 'notifications.read',
    support: 'partial',
    supportNoteKey: 'module.marketing.partial',
    backendRoutes: [
      'GET /v1/business/stores/{store}/notifications',
      'GET /v1/business/stores/{store}/notifications/{notification}',
    ],
    component: page.marketing,
  },
  {
    key: 'reports',
    routeName: 'reports',
    path: '/reports',
    labelKey: 'nav.reports',
    descriptionKey: 'module.reports.description',
    icon: 'pi pi-chart-bar',
    group: 'growth',
    permission: 'reports.read',
    support: 'partial',
    supportNoteKey: 'module.reports.partial',
    backendRoutes: [
      'GET /v1/business/stores/{store}/reports/summary',
      'GET /v1/business/stores/{store}/reports/export',
    ],
    component: page.reports,
  },
  {
    key: 'devices',
    routeName: 'devices',
    path: '/devices',
    labelKey: 'nav.devices',
    descriptionKey: 'module.devices.description',
    icon: 'pi pi-desktop',
    group: 'platform',
    permission: 'platform.devices.read',
    support: 'supported',
    backendRoutes: [
      'GET /v1/management/devices',
      'GET /v1/management/devices/{device}',
      'POST /v1/management/devices/{device}/state',
    ],
    component: page.devices,
  },
  {
    key: 'audit',
    routeName: 'audit',
    path: '/audit',
    labelKey: 'nav.audit',
    descriptionKey: 'module.audit.description',
    icon: 'pi pi-history',
    group: 'platform',
    permission: 'platform.audit.read',
    support: 'supported',
    backendRoutes: ['GET /v1/management/audit-events'],
    component: page.audit,
  },
  {
    key: 'settings',
    routeName: 'settings',
    path: '/settings',
    labelKey: 'nav.settings',
    descriptionKey: 'module.settings.description',
    icon: 'pi pi-cog',
    group: 'system',
    permission: null,
    support: 'supported',
    backendRoutes: ['GET /v1/auth/me'],
    component: page.settings,
  },
]

const byKey = new Map<string, ModuleDefinition>(MODULES.map((module) => [module.key, module]))

export function moduleByKey(key: ModuleKey): ModuleDefinition {
  const found = byKey.get(key)
  if (found === undefined) throw new Error(`Unknown module: ${key}`)
  return found
}

export function moduleByRouteName(routeName: string): ModuleDefinition | null {
  return MODULES.find((module) => module.routeName === routeName) ?? null
}

export interface ModuleAccess {
  can(permission: string): boolean
}

/**
 * A module is visible when the session holds its permission. Dashboard and settings declare
 * `null`, so an authenticated user always has a way back and a way out.
 */
export function isModuleVisible(module: ModuleDefinition, access: ModuleAccess): boolean {
  return module.permission === null || access.can(module.permission)
}

export function visibleModules(access: ModuleAccess): ModuleDefinition[] {
  return MODULES.filter((module) => isModuleVisible(module, access))
}

export interface NavigationGroupView {
  key: NavigationGroupKey
  labelKey: MessageKey
  items: readonly ModuleDefinition[]
}

const GROUP_LABELS: Readonly<Record<NavigationGroupKey, MessageKey>> = {
  operations: 'nav.group.operations',
  growth: 'nav.group.growth',
  platform: 'nav.group.platform',
  system: 'nav.group.system',
}

const GROUP_ORDER: readonly NavigationGroupKey[] = ['operations', 'growth', 'platform', 'system']

/** Groups that end up empty are dropped, so the sidebar never shows a heading with no items. */
export function buildNavigation(access: ModuleAccess): NavigationGroupView[] {
  const visible = visibleModules(access)
  return GROUP_ORDER.map((key) => ({
    key,
    labelKey: GROUP_LABELS[key],
    items: visible.filter((module) => module.group === key),
  })).filter((group) => group.items.length > 0)
}

export function moduleAvailability(module: ModuleDefinition): ModuleAvailability {
  return module.support === 'unsupported' ? 'placeholder' : 'available'
}
