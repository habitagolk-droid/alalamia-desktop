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
  'readiness.allRegistered': 'كل العمليات المطلوبة مسجّلة',
  'readiness.operation': 'العملية',
  'readiness.status': 'الحالة',
  'readiness.registered': 'مسجّلة',
  'readiness.missing': 'غير مسجّلة',
  'readiness.required': 'مطلوبة',
  'readiness.optional': 'اختيارية',
  'readiness.overallSummary': 'العمليات المطلوبة المسجّلة: {registered} من {total}',
  'readiness.moduleSummary': 'مسجّل {registered} من {total} عمليات مطلوبة',
  'readiness.progressLabel': 'تقدّم تسجيل عقود Backend',
  'readiness.handoffNote':
    'لتسجيل العقود يلزم مستند API موثّق من مالك Backend العالمية. التفاصيل في OPERATIONS_HANDOFF.md.',

  'readiness.module.conversations': 'المحادثات وخدمة العملاء',
  'readiness.module.marketing': 'الإشعارات والحملات',
  'readiness.module.reports': 'التقارير والتحليلات',
  'readiness.module.settings': 'إعدادات النظام',
  'readiness.module.devices': 'الأجهزة المكتبية',
  'readiness.module.security': 'الأمان والتكاملات',

  'range.title': 'نطاق التقرير',
  'range.presetLabel': 'الفترات الجاهزة',
  'range.preset.today': 'اليوم',
  'range.preset.last7Days': 'آخر 7 أيام',
  'range.preset.last30Days': 'آخر 30 يوماً',
  'range.preset.thisMonth': 'هذا الشهر',
  'range.from': 'من تاريخ',
  'range.to': 'إلى تاريخ',
  'range.selected': 'الفترة المحددة: {from} إلى {to}',
  'range.noData':
    'هذا الفلتر يعمل محلياً فقط. لا تُعرض بيانات تقارير حتى تُسجَّل عقود التقارير.',
  'range.error.invalid-date': 'أدخل تاريخاً صالحاً.',
  'range.error.order': 'تاريخ البداية يجب أن يسبق تاريخ النهاية.',
  'range.error.too-long': 'المدة تتجاوز 366 يوماً.',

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

  'device.policy.title': 'سياسة إدارة الأجهزة',
  'device.policy.body':
    'تُدار الأجهزة المكتبية كسجلات حالة وتفويض فقط. لا تُعرض بيانات أجهزة حتى تُسجَّل عقود الأجهزة.',
  'device.policy.actionLabel': 'الإجراءات الموثقة فقط',
  'device.policy.blocked': 'عمليات الأجهزة غير مسجّلة بعد: {count}. لا يمكن عرض أو تعديل أي جهاز.',
  'device.policy.ready': 'عمليات الأجهزة مسجّلة، ويمكن عرض السجلات.',
  'device.policy.remote':
    'لا يوجد أي تحكم عن بعد أو تنفيذ أوامر على الجهاز؛ هذه الأفعال غير موثقة ومرفوضة.',
} as const

export type OperationsMessageKey = keyof typeof ar

const en: Record<OperationsMessageKey, string> = {
  'readiness.sectionTitle': 'Backend integration readiness',
  'readiness.explainer':
    'This panel shows the real state of registered contracts in the verified registry. No operational data or estimated figures are displayed.',
  'readiness.ready': 'Ready',
  'readiness.blocked': 'Blocked — contracts not registered',
  'readiness.allRegistered': 'All required operations are registered',
  'readiness.operation': 'Operation',
  'readiness.status': 'Status',
  'readiness.registered': 'Registered',
  'readiness.missing': 'Not registered',
  'readiness.required': 'Required',
  'readiness.optional': 'Optional',
  'readiness.overallSummary': 'Required operations registered: {registered} of {total}',
  'readiness.moduleSummary': '{registered} of {total} required operations registered',
  'readiness.progressLabel': 'Backend contract registration progress',
  'readiness.handoffNote':
    'Registering contracts requires a documented API from the Alalamia backend owner. See OPERATIONS_HANDOFF.md.',

  'readiness.module.conversations': 'Conversations & customer service',
  'readiness.module.marketing': 'Notifications & campaigns',
  'readiness.module.reports': 'Reports & analytics',
  'readiness.module.settings': 'System settings',
  'readiness.module.devices': 'Desktop devices',
  'readiness.module.security': 'Security & integrations',

  'range.title': 'Report range',
  'range.presetLabel': 'Preset periods',
  'range.preset.today': 'Today',
  'range.preset.last7Days': 'Last 7 days',
  'range.preset.last30Days': 'Last 30 days',
  'range.preset.thisMonth': 'This month',
  'range.from': 'From date',
  'range.to': 'To date',
  'range.selected': 'Selected period: {from} to {to}',
  'range.noData':
    'This filter runs locally only. No report data is shown until report contracts are registered.',
  'range.error.invalid-date': 'Enter a valid date.',
  'range.error.order': 'The start date must be before the end date.',
  'range.error.too-long': 'The period exceeds 366 days.',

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

  'device.policy.title': 'Device management policy',
  'device.policy.body':
    'Desktop devices are managed as status and authorization records only. No device data is shown until device contracts are registered.',
  'device.policy.actionLabel': 'Documented actions only',
  'device.policy.blocked':
    'Device operations are not registered yet: {count}. No device can be listed or changed.',
  'device.policy.ready': 'Device operations are registered; records can be listed.',
  'device.policy.remote':
    'There is no remote control or command execution on the device; those actions are undocumented and rejected.',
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
