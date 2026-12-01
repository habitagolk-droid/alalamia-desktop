import { MODULES, moduleAvailability } from '@/modules/registry'
import type { NavigationGroup, NavigationGroupKey, NavigationItem } from '@/types/navigation'
import type { MessageKey } from '@/locales'

const GROUP_LABELS: Readonly<Record<NavigationGroupKey, MessageKey>> = {
  operations: 'nav.group.operations',
  growth: 'nav.group.growth',
  platform: 'nav.group.platform',
  system: 'nav.group.system',
}

const GROUP_ORDER: readonly NavigationGroupKey[] = ['operations', 'growth', 'platform', 'system']

/**
 * Static view of every registered module. The shell renders a permission-filtered view
 * (`buildNavigation` in the module registry); this constant stays for readiness panels that
 * describe the product surface itself.
 */
export const NAVIGATION_GROUPS: readonly NavigationGroup[] = GROUP_ORDER.map((key) => ({
  key,
  labelKey: GROUP_LABELS[key],
  items: MODULES.filter((module) => module.group === key).map(
    (module): NavigationItem => ({
      key: module.key,
      routeName: module.routeName as NavigationItem['routeName'],
      icon: module.icon,
      labelKey: module.labelKey,
      availability: moduleAvailability(module),
    }),
  ),
})).filter((group) => group.items.length > 0)
