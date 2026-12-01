# تقرير المهمة 13 — إكمال وحدات الـ ERP والتحقق الحي ضد platform-core

المستودع: `habitagolk-droid/alalamia-desktop`
الفرع: `integration/backend-wiring` (PR #2 → `main`)
الـ commit: `623b08b167ce54fd8bb7c5c6359f4a7bc4db5633`
التاريخ: 2026-12-01
الحالة: **مكتملة — كل الاختبارات المحلية والحيّة ناجحة، وبناء MSI على Windows ناجح**

---

## 1. ما تم تنفيذه فعلياً

### وحدات جديدة تقرأ بيانات حقيقية

| الوحدة | المسار | ما تعرضه من الـ Backend |
| --- | --- | --- |
| المتاجر | `src/modules/stores/` | `stores.list` — قائمة المتاجر المتاحة للحساب |
| الفريق | `src/modules/team/` | `directory.members` + أدوار العضو |
| لوحة القيادة | `src/modules/dashboard/StoreMetricsCard.vue` | `reports.summary` (مبيعات اليوم، الطلبات، متوسط السلة) |

### تفاصيل كانت غائبة

- `customers`: تفاصيل العميل مع الموافقات والمجموعات والمحادثات المرتبطة.
- `orders`: تفاصيل الطلب مع بنود الطلب (line items) والمجاميع.
- `marketing`: تفاصيل الإشعار.
- `reports`: ملخص المتجر + جدول نشاط الفريق.
- `conversations`: تغيير الأولوية، إغلاق بتأكيد صريح، وإعادة فتح المحادثة المغلقة — كلها عبر منفذ
  قابل للحقن `src/modules/conversations/actions.ts`.

### إصلاحات جوهرية

1. **`LoginPage.vue`: `configured` كـ Boolean غائب يُحوَّل إلى `false`.** كان ذلك يعطّل زر الدخول في
   كل بناء لا يمرّر الخاصية. صار `boolean | undefined` مع `withDefaults(..., { configured: undefined })`.
2. **تواقيع خدمات كانت مقلوبة**: `customers.detail`, `orders.detail`, `notifications.detail` كانت
   تُستدعى `(id, { storeId })` بينما العقد `(storeId, id)`.
3. **`SimpleTable.vue`**: عمود إجراء صريح لكل صف (`emit('select')`) بدل `row-click` غير الموثوق في
   jsdom وغير المتاح للوحة المفاتيح.
4. **طبقة الأخطاء**: أغلفة أخطاء الـ Backend (`error.code`, `message`, `errors`, `x-request-id`) تُقرأ
   بأمان وتظهر كرسالة حقيقية بدل `HTTP 422` مجرّدة — دون تسريب جسم الطلب إلى السجلات.
5. **شريط «لا اتصال»** عبر `src/composables/useNetworkState.ts`.

## 2. الملفات المنشأة/المعدّلة (47 ملفاً، +2497/−67)

جديد: `src/composables/useNetworkState.ts`، `src/modules/conversations/actions.ts`،
`src/modules/dashboard/StoreMetricsCard.vue`، `src/modules/stores/*`، `src/modules/team/*`،
`src/services/integrations.ts`، `src/services/reports.ts`،
`tests/live/backend.spec.ts`، `tests/component/{conversationsActions,customersOrdersDetail,networkOffline,notificationsDetail,reportsSummary,storeMetrics,storesTeam}.spec.ts`،
`tests/unit/{apiFailure,sessionRestoreConcurrency}.spec.ts`.

معدّل: `src/api/{client,contracts,envelope,errors}.ts`، `src/auth/sessionService.ts`،
`src/components/data/SimpleTable.vue`، `src/layouts/ErpLayout.vue`، `src/locales/{ar,en}.ts`،
صفحات الوحدات، `src/queries/useResourceQuery.ts`، `src/router/{index,navigation}.ts`،
`src/services/{conversations,index,notifications}.ts`، `src/stores/session.ts`، `.github/workflows/ci.yml`،
`README.md`، `AGENTS.md`.

## 3. نتائج الاختبارات (منفّذة فعلياً في هذه الجلسة)

| الفحص | الأمر | النتيجة |
| --- | --- | --- |
| تثبيت نظيف للاعتماديات | `npm ci` | ✅ (تحذير `install-scripts` من npm 11 حول esbuild، لا يؤثر: البناء ناجح) |
| فحص الأنواع strict | `npm run typecheck` | ✅ 0 أخطاء |
| اختبارات الوحدات/المكوّنات | `npm run test` | ✅ **278 نجحت** في 50 ملفاً بعد ضبط متغيرات الحي؛ وبدونها 270 نجحت + 8 متخطاة (اختبارات الحي تُتخطّى تلقائياً) |
| بناء الإنتاج | `npm run build` | ✅ `dist/` — JS 996.45 kB (243.60 kB gzip)، CSS 29.40 kB (7.00 kB gzip) |
| Rust fmt/clippy/check/test | `cargo fmt --check`، `cargo clippy --all-targets -- -D warnings`، `cargo check --all-targets`، `cargo test` | ✅ 6 اختبارات Rust ناجحة |
| تكامل حي مع Backend فعلي | `npx vitest run tests/live/backend.spec.ts` | ✅ **8/8 نجحت** |

### تفصيل الاختبار الحي (8/8)

شغّل طبقة العميل الإنتاجية نفسها (`ApiClient → services → parsers`) مقابل
`platform-core` على `http://127.0.0.1:8000/api`:

1. تسجيل الدخول واستخراج رمز الوصول.
2. `customers.list` + `customers.detail` (موافقات/مجموعات/محادثات).
3. `orders.list` + `orders.detail` (بنود الطلب).
4. `notifications.list` + `notifications.detail`.
5. `reports.summary` (مقاييس المتجر).
6. دورة كتابة كاملة على محادثة حقيقية: أولوية `high` ← إغلاق ← إعادة فتح ← **إرجاع الأولوية الأصلية**.
7. `integrations.status`.
8. دليل المتاجر والأعضاء (`directory.stores`, `directory.members`).

بعد ذلك أُعيدت حالة المحادثة إلى قيمتها الأصلية، فلا تبقى كتابات تجريبية في قاعدة التطوير.

### تحذير البناء

حجم حزمة JS 996 kB يتجاوز حد التحذير (500 kB). غير معطّل للبناء، ومسجَّل هنا بدل تجاهله.

## 4. GitHub Actions

- التشغيل: [CI run 46643166352](https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46643166352)
  على `623b08b`.
- النتيجة: **success** للوظائف الثلاث:
  - Frontend (typecheck + build) ✅
  - Rust (fmt + clippy + test) ✅
  - Windows MSI build ✅
- أثر MSI: `alalamia-desktop-msi` — **3,893,911 بايت** (Windows x64، `msi`).
- التشغيل النهائي على `6225db9` (بعد تقرير المهمة): [46644210872](https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46644210872) — **success** للوظائف الثلاث، أثر MSI 3,893,904 بايت.

## 5. ملاحظات تشغيلية

- **إعداد عنوان الـ Backend**: يمكن ضبط متغيّر المستودع `ALALAMIA_API_BASE_URL` (Variables وليس
  Secrets) ليُدمج العنوان في مثبّت الـ MSI عبر `VITE_ALALAMIA_API_BASE_URL`. البناء بدون ضبط يبقى
  «غير مهيّأ» ويرفض المصادقة — سلوك آمن مقصود، ولا أسرار في المستودع.
- **الدخول من المتصفح غير ممكن عن قصد**: رمز التجديد يُحفظ في مخزن بيانات الاعتماد في النظام، وأي
  بيئة بلا مخزن آمن تفشل مغلقة. لذلك يلزم التحقق من المسارات الموثّقة عبر الاختبار الحي أو تطبيق
  سطح المكتب نفسه.
- **حدود الـ Backend المعروفة والمعروضة بصدق**: حالة قراءة الإشعار لكل مستخدم، تصدير CSV للتقارير،
  وإرسال الحملات — لا تُقلَّد في الواجهة ولا يُدّعى أنها تعمل.

## 6. عوائق

لا يوجد عائق يمنع التسليم. العائق الوحيد الذي صادفناه هو تحديد معدّل تسجيل الدخول في Backend التطوير
(`429 Too Many Attempts`) عند تكرار التشغيل الحي بسرعة؛ يُحلّ بالانتظار دقيقة، ولا يمسّ التطبيق.
