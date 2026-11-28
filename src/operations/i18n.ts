import { computed, type ComputedRef } from 'vue'
import type { LocaleCode } from '@/locales'
import { useAppStore } from '@/stores/app'
import type { OperationsModuleKey } from './types'

/**
 * Operations-track messages live in their own namespace so that new modules never
 * block on the shared dictionaries during parallel work. They are typed against the
 * Arabic source and must be merged into `src/locales` once both tracks agree.
 */
const ar = {
  'readiness.sectionTitle': 'جاهزية تكامل Backend',
  'readiness.explainer':
    'تعرض هذه اللوحة حالة العقود المسجّلة فعلياً في سجل العقود المثبتة. لا تُعرض بيانات تشغيلية ولا أرقام تقديرية.',
  'readiness.ready': 'جاهز',
  'readiness.blocked': 'محجوب — عقود غير مسجّلة',
  'readiness.missingSummary': 'عمليات مطلوبة غير مسجّلة: {count}',
  'readiness.allRegistered': 'كل العمليات المطلوبة مسجّلة',
  'readiness.operation': 'العملية',
  'readiness.status': 'الحالة',
  'readiness.registered': 'مسجّلة',
  'readiness.missing': 'غير مسجّلة',
  'readiness.required': 'مطلوبة',
  'readiness.optional': 'اختيارية',
  'readiness.handoffNote':
    'لتسجيل العقود يلزم مستند API موثّق من مالك Backend العالمية. التفاصيل في OPERATIONS_HANDOFF.md.',

  'readiness.module.conversations': 'المحادثات وخدمة العملاء',
  'readiness.module.marketing': 'الإشعارات والحملات',
  'readiness.module.reports': 'التقارير والتحليلات',
  'readiness.module.settings': 'إعدادات النظام',
  'readiness.module.devices': 'الأجهزة المكتبية',
  'readiness.module.security': 'الأمان والتكاملات',

  'op.conversations.list': 'قائمة المحادثات',
  'op.conversations.messages': 'سجل الرسائل',
  'op.conversations.assign': 'إسناد المحادثة لموظف',
  'op.conversations.setStatus': 'تغيير حالة المحادثة',
  'op.conversations.setMode': 'التحويل بين الذكاء الاصطناعي والموظف',

  'op.notifications.list': 'مركز الإشعارات',
  'op.campaigns.list': 'قائمة الحملات',
  'op.campaigns.create': 'إنشاء حملة',
  'op.campaigns.schedule': 'جدولة الحملة',
  'op.audiences.segment': 'تقسيم الجمهور',
  'op.integrations.messagingStatus': 'حالة قنوات الرسائل',

  'op.reports.orders': 'تقرير الطلبات',
  'op.reports.customers': 'تقرير العملاء',
  'op.reports.products': 'تقرير المنتجات',
  'op.reports.conversations': 'تقرير المحادثات',
  'op.reports.campaigns': 'تقرير الحملات',
  'op.reports.export': 'تصدير التقارير',

  'op.settings.get': 'قراءة إعدادات النظام',
  'op.settings.update': 'تحديث إعدادات النظام',
  'op.employees.list': 'قائمة الموظفين',
  'op.roles.list': 'قائمة الأدوار',

  'op.devices.list': 'قائمة الأجهزة',
  'op.devices.register': 'تسجيل جهاز',
  'op.devices.authorize': 'تفويض جهاز',
  'op.devices.revoke': 'تعطيل جهاز',

  'op.integrations.status': 'حالة التكاملات',
  'op.audit.events': 'سجل أحداث التدقيق',
} as const

export type OperationsMessageKey = keyof typeof ar

const en: Record<OperationsMessageKey, string> = {
  'readiness.sectionTitle': 'Backend integration readiness',
  'readiness.explainer':
    'This panel shows the real state of registered contracts in the verified registry. No operational data or estimated figures are displayed.',
  'readiness.ready': 'Ready',
  'readiness.blocked': 'Blocked — contracts not registered',
  'readiness.missingSummary': 'Required operations not registered: {count}',
  'readiness.allRegistered': 'All required operations are registered',
  'readiness.operation': 'Operation',
  'readiness.status': 'Status',
  'readiness.registered': 'Registered',
  'readiness.missing': 'Not registered',
  'readiness.required': 'Required',
  'readiness.optional': 'Optional',
  'readiness.handoffNote':
    'Registering contracts requires a documented API from the Alalamia backend owner. See OPERATIONS_HANDOFF.md.',

  'readiness.module.conversations': 'Conversations & customer service',
  'readiness.module.marketing': 'Notifications & campaigns',
  'readiness.module.reports': 'Reports & analytics',
  'readiness.module.settings': 'System settings',
  'readiness.module.devices': 'Desktop devices',
  'readiness.module.security': 'Security & integrations',

  'op.conversations.list': 'Conversation list',
  'op.conversations.messages': 'Message history',
  'op.conversations.assign': 'Assign conversation to an employee',
  'op.conversations.setStatus': 'Change conversation status',
  'op.conversations.setMode': 'Switch between AI and human agent',

  'op.notifications.list': 'Notification center',
  'op.campaigns.list': 'Campaign list',
  'op.campaigns.create': 'Create campaign',
  'op.campaigns.schedule': 'Schedule campaign',
  'op.audiences.segment': 'Audience segmentation',
  'op.integrations.messagingStatus': 'Messaging channel status',

  'op.reports.orders': 'Orders report',
  'op.reports.customers': 'Customers report',
  'op.reports.products': 'Products report',
  'op.reports.conversations': 'Conversations report',
  'op.reports.campaigns': 'Campaigns report',
  'op.reports.export': 'Report export',

  'op.settings.get': 'Read system settings',
  'op.settings.update': 'Update system settings',
  'op.employees.list': 'Employee list',
  'op.roles.list': 'Role list',

  'op.devices.list': 'Device list',
  'op.devices.register': 'Register device',
  'op.devices.authorize': 'Authorize device',
  'op.devices.revoke': 'Revoke device',

  'op.integrations.status': 'Integration status',
  'op.audit.events': 'Audit event log',
}

export const operationsDictionaries: Readonly<
  Record<LocaleCode, Readonly<Record<OperationsMessageKey, string>>>
> = {
  ar,
  en,
}

export function operationsModuleLabelKey(module: OperationsModuleKey): OperationsMessageKey {
  return `readiness.module.${module}`
}

export interface UseOperationsI18n {
  locale: ComputedRef<LocaleCode>
  t: (key: OperationsMessageKey, params?: Readonly<Record<string, string | number>>) => string
}

export function useOperationsI18n(): UseOperationsI18n {
  const store = useAppStore()
  const locale = computed(() => store.locale)

  const t = (key: OperationsMessageKey, params?: Readonly<Record<string, string | number>>): string => {
    const template = operationsDictionaries[locale.value][key]
    if (params === undefined) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = params[name]
      return value === undefined ? match : String(value)
    })
  }

  return { locale, t }
}
