import type { NavigationGroup } from '@/types/navigation'

export const NAVIGATION_GROUPS: readonly NavigationGroup[] = [
  {
    key: 'operations',
    labelKey: 'nav.group.operations',
    items: [
      { key: 'dashboard', routeName: 'dashboard', icon: 'pi pi-th-large', labelKey: 'nav.dashboard', availability: 'available' },
      { key: 'orders', routeName: 'orders', icon: 'pi pi-shopping-bag', labelKey: 'nav.orders', availability: 'placeholder' },
      { key: 'products', routeName: 'products', icon: 'pi pi-box', labelKey: 'nav.products', availability: 'placeholder' },
      { key: 'customers', routeName: 'customers', icon: 'pi pi-users', labelKey: 'nav.customers', availability: 'placeholder' },
      { key: 'conversations', routeName: 'conversations', icon: 'pi pi-comments', labelKey: 'nav.conversations', availability: 'placeholder' },
    ],
  },
  {
    key: 'growth',
    labelKey: 'nav.group.growth',
    items: [
      { key: 'marketing', routeName: 'marketing', icon: 'pi pi-megaphone', labelKey: 'nav.marketing', availability: 'placeholder' },
      { key: 'reports', routeName: 'reports', icon: 'pi pi-chart-bar', labelKey: 'nav.reports', availability: 'placeholder' },
    ],
  },
  {
    key: 'system',
    labelKey: 'nav.group.system',
    items: [
      { key: 'settings', routeName: 'settings', icon: 'pi pi-cog', labelKey: 'nav.settings', availability: 'available' },
    ],
  },
]
