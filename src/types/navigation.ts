import type { MessageKey } from '@/locales'

export type ModuleKey =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'customers'
  | 'conversations'
  | 'team'
  | 'stores'
  | 'marketing'
  | 'reports'
  | 'devices'
  | 'audit'
  | 'settings'

/** `placeholder` means the route exists but has no functional behaviour yet. */
export type ModuleAvailability = 'available' | 'placeholder'

export type NavigationGroupKey = 'operations' | 'growth' | 'platform' | 'system'

export interface NavigationItem {
  key: ModuleKey
  routeName: ModuleKey
  icon: string
  labelKey: MessageKey
  availability: ModuleAvailability
}

export interface NavigationGroup {
  key: NavigationGroupKey
  labelKey: MessageKey
  items: readonly NavigationItem[]
}
