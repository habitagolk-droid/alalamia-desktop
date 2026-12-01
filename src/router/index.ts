import { createRouter, createWebHashHistory, type RouteRecordRaw, type Router, type RouterHistory } from 'vue-router'
import { createAuthGuard } from '@/auth/routeAccess'
import { AUTH_LOGIN_ROUTE_NAME, AUTH_RUNTIME_ENABLED } from '@/auth/runtime'
import { apiEnv } from '@/api'
import { useSessionStore } from '@/stores/session'
import type { MessageKey } from '@/locales'
import type { ModuleAvailability, ModuleKey } from '@/types/navigation'
import DashboardPage from '@/modules/dashboard/DashboardPage.vue'
import OrdersPage from '@/modules/orders/OrdersPage.vue'
import ProductsPage from '@/modules/products/ProductsPage.vue'
import CustomersPage from '@/modules/customers/CustomersPage.vue'
import ConversationsPage from '@/modules/conversations/ConversationsPage.vue'
import TeamPage from '@/modules/team/TeamPage.vue'
import StoresPage from '@/modules/stores/StoresPage.vue'
import MarketingPage from '@/modules/marketing/MarketingPage.vue'
import ReportsPage from '@/modules/reports/ReportsPage.vue'
import SettingsPage from '@/modules/settings/SettingsPage.vue'
import LoginPage from '@/modules/auth/LoginPage.vue'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey: MessageKey
    moduleKey: ModuleKey
    availability: ModuleAvailability
  }
}

export const routes: readonly RouteRecordRaw[] = [
  {
    path: '/login',
    name: AUTH_LOGIN_ROUTE_NAME,
    component: LoginPage,
    meta: { titleKey: 'auth.title', moduleKey: 'dashboard', availability: 'available', public: true },
  },
  {
    path: '/',
    name: 'dashboard',
    component: DashboardPage,
    meta: { titleKey: 'page.dashboard.title', moduleKey: 'dashboard', availability: 'available' },
  },
  {
    path: '/orders',
    name: 'orders',
    component: OrdersPage,
    meta: { titleKey: 'page.orders.title', moduleKey: 'orders', availability: 'available', permission: 'orders.read' },
  },
  {
    path: '/products',
    name: 'products',
    component: ProductsPage,
    meta: { titleKey: 'page.products.title', moduleKey: 'products', availability: 'available', permission: 'products.read' },
  },
  {
    path: '/customers',
    name: 'customers',
    component: CustomersPage,
    meta: { titleKey: 'page.customers.title', moduleKey: 'customers', availability: 'available', permission: 'customers.read' },
  },
  {
    path: '/conversations',
    name: 'conversations',
    component: ConversationsPage,
    meta: { titleKey: 'page.conversations.title', moduleKey: 'conversations', availability: 'available', permission: 'conversations.read' },
  },
  {
    path: '/team',
    name: 'team',
    component: TeamPage,
    meta: { titleKey: 'page.team.title', moduleKey: 'team', availability: 'available', permission: 'members.read' },
  },
  {
    path: '/stores',
    name: 'stores',
    component: StoresPage,
    meta: { titleKey: 'page.stores.title', moduleKey: 'stores', availability: 'available' },
  },
  {
    path: '/marketing',
    name: 'marketing',
    component: MarketingPage,
    meta: { titleKey: 'page.marketing.title', moduleKey: 'marketing', availability: 'available', permission: 'notifications.read' },
  },
  {
    path: '/reports',
    name: 'reports',
    component: ReportsPage,
    meta: { titleKey: 'page.reports.title', moduleKey: 'reports', availability: 'available', permission: 'reports.read' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsPage,
    meta: { titleKey: 'page.settings.title', moduleKey: 'settings', availability: 'available' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export interface RouterOptions {
  /**
   * Force the auth guard on or off. Defaults to "on only for a configured build": a bundle
   * without a backend base URL has nothing to authenticate against, so it keeps rendering
   * the shell with every module in its blocked state instead of an unusable login form.
   */
  enforceAuth?: boolean
}

export function createAppRouter(
  history: RouterHistory = createWebHashHistory(),
  options: RouterOptions = {},
): Router {
  const router = createRouter({
    history,
    routes: routes as RouteRecordRaw[],
    scrollBehavior: () => ({ top: 0 }),
  })

  const enforceAuth = options.enforceAuth ?? (AUTH_RUNTIME_ENABLED && apiEnv.baseUrl !== null)

  if (enforceAuth) {
    router.beforeEach(
      createAuthGuard({
        getSession: () => useSessionStore().snapshot,
        getPolicy: () => useSessionStore().policy,
        loginRouteName: AUTH_LOGIN_ROUTE_NAME,
      }),
    )
  }

  return router
}
