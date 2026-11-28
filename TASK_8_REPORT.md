# تقرير المهمة 8 — الإشعارات والحملات

المستودع: `habitagolk-droid/alalamia-desktop`
الفرع: `main`
التاريخ: 2026-11-28
حالة المهمة: **جزئية — سياسة إرسال آمنة ولوحة جاهزية فقط، لا إرسال ولا حملات**

> **تحديث 2026-11-28 (لاحق لهذا التقرير):** بعد تحصين الأمان وهيكل مصادقة Core أصبحت الحزمة 25 ملفاً / 129 اختباراً، لكن الجلسة ما زالت غير مفعّلة (`AUTH_CONTRACTS` فارغ، `AUTH_RUNTIME_ENABLED=false`). أرقام هذا التقرير تخص commit التنفيذ `8b64648`. التفاصيل في `TASK_11_REPORT.md` و`TASK_12_REPORT.md`.

---

## 1. ما تم تنفيذه فعلياً

1. **كتالوج المتطلبات التعاقدية** في `src/operations/contracts.ts`:
   `notifications.list`, `campaigns.list`, `campaigns.create`, `campaigns.schedule`, `audiences.segment`, `integrations.messagingStatus`.
2. **سياسة إرسال حملات deny-by-default** في `src/operations/campaignSafety.ts`:
   - تمنع الإرسال عند غياب الموافقة التشغيلية.
   - تمنع الإرسال خارج بيئة الإنتاج.
   - تمنع الإرسال دون عقد مسجّل.
   - تمنع الإرسال إذا كانت القناة معطّلة في تكامل Backend.
   - تمنع الجمهور الفارغ والجدولة في الماضي.
   - لا تُنفّذ أي إرسال بذاتها؛ هي قرار فقط.
3. **لوحة جاهزية** في صفحة الإشعارات والحملات تعرض 6 عمليات مطلوبة «غير مسجّلة».
4. **اختبارات** لكل مسار منع، ومسار السماح الوحيد عند تحقق كل الشروط.

## 2. الملفات المتغيرة

| الملف | التغيير |
| --- | --- |
| `src/operations/campaignSafety.ts` | جديد — سياسة الإرسال |
| `src/operations/contracts.ts` | جديد — متطلبات التسويق |
| `src/components/operations/OperationsReadinessPanel.vue` | جديد — لوحة الجاهزية |
| `src/modules/marketing/MarketingPage.vue` | تعديل — إضافة اللوحة |
| `tests/unit/operationsCampaignSafety.spec.ts` | جديد — 7 اختبارات |
| `tests/unit/operationsContracts.spec.ts` | جديد — يغطي كتالوج التسويق |
| `tests/component/operationsReadiness.spec.ts` | جديد — يغطي صفحة الحملات |

لم يُعدَّل أي ملف مشترك أو Core.

## 3. APIs المستخدمة ومصدر توثيقها

- **لا يوجد أي استدعاء API ولا إرسال رسالة.**
- `VERIFIED_CONTRACTS` فارغ؛ `integrations.messagingStatus` غير متاح، لذلك كل قناة تعتبر غير مفعّلة.
- لا قنوات (SMS/WhatsApp/Email/FCM) مخترعة؛ القنوات ستُقرأ من Backend عند توفر العقد.

## 4. الاختبارات ونتائجها

| الأمر | النتيجة |
| --- | --- |
| `npm run typecheck` | ✅ بدون أخطاء |
| `npm run test` | ✅ 17 ملفاً / 85 اختباراً |
| `operationsCampaignSafety` | ✅ 7/7 |
| `operationsReadiness` | ✅ 5/5 (تشمل صفحة التسويق) |
| `npx vite build` | ✅ 347 وحدة |

**تحقق بصري:** صفحة «الإشعارات والحملات» تعرض حالة محجوبة و6 عمليات غير مسجّلة، بلا جداول حملات أو أرقام إرسال.

## 5. ما لم يُنفذ (مقصود)

- صندوق الإشعارات وقراءة/تعليم كمقروء.
- إنشاء/تعديل/جدولة/إلغاء الحملات.
- تقسيم الجمهور حسب العملاء/المجموعات/المنتجات.
- معاينة حجم الجمهور والنتائج (delivered/failed/opened).
- أي إرسال حقيقي لأي قناة.
- حالة تكامل القنوات (غير متاحة من Backend).

## 6. العوائق والاعتماديات

| العائق | الأثر |
| --- | --- |
| لا عقود حملات/جمهور/إشعارات | حجب كل الوظائف |
| لا `integrations.messagingStatus` | لا يمكن معرفة القنوات المفعّلة |
| لا مصادقة/صلاحيات | حجب الحملات وإدارة الجمهور |
| لا بيانات عملاء/منتجات (Core) | لا تقسيم جمهور حقيقي |
| موافقة تشغيلية منفصلة | مطلوبة قبل أي إرسال (بوابة G7) |

## 7. Git و CI

- Commit التنفيذ: `8b646485af0dd6319c59989d296cbd65a3ca0719`
- دُفع إلى `origin/main` مع تطابق SHA.
- CI: التشغيل `46193767960` — ✅ ناجح بالكامل (Frontend + Rust + Windows MSI).

## 8. الخطوة التالية

بعد G1 + G4 (عقد الحملات وحالة القنوات): بناء صندوق الإشعارات أولاً، ثم مسودات الحملات ومعاينة الجمهور (بلا إرسال)، ثم الإرسال فقط بعد G7.

## 9. Phase 2 — سياسة إرسال الحملات (2026-11-28)

**ما تم فعلياً:**

- أُضيف `CampaignSendPolicy.vue` إلى صفحة التسويق: يعرض ستة ضوابط فعلية قبل أي إرسال (موافقة تشغيلية، إنتاج، عقد، قناة، جمهور، جدولة)، وحالة محجوبة مشتقة من سجل العقود.
- النص يصرح بأنه لا توجد أزرار إرسال أو معاينة جمهور، ولا تُنشأ قنوات أو بيانات.
- حُصّن `evaluateCampaignSend`: يرفض عدد الجمهور الكسري/غير المنتهي (يجب عدد صحيح موجب)، ويرفض `scheduledAt` غير صالح بدل اعتباره مستقبلاً.
- لا تُعرض أي قناة SMS/WhatsApp/Email/FCM لأن `integrations.messagingStatus` غير مسجل.

**الملفات:** `src/components/operations/CampaignSendPolicy.vue`، `src/modules/marketing/MarketingPage.vue`، `src/operations/campaignSafety.ts`، `src/operations/i18n.ts`، `src/operations/contracts.ts`، `tests/component/campaignSendPolicy.spec.ts`، `tests/unit/operationsCampaignSafety.spec.ts`.

**الاختبارات:** 3 اختبارات مكوّن للسياسة (حالة، ستة ضوابط، غياب أزرار/نماذج/جداول، إنجليزية بلا عربية)، و8 اختبارات وحدة للسياسة. الحزمة 37/227.

**ما لم يُنفذ:** صندوق الإشعارات، الحملات، الجمهور، الجدولة، القنوات، النتائج، وأي إرسال حقيقي.

**Commit التشغيل:** `b41db2e0ceec0ab9390d28bfa9fb598df93b7c02` — مدمج في `34b30fdef234e69f4a7d3516d8cdf3871a475427` — CI `46200531586` ✅ (Frontend + Rust + Windows MSI؛ النتيجة الكاملة في `TASK_12_REPORT.md`).
