# تقرير المهمة 1 — ERP Navigation Shell & API Client Foundation

المستودع: `habitagolk-droid/alalamia-desktop`
الفرع: `main`
التاريخ: 2026-11-28

---

## 1. حالة المستودع قبل العمل

- `git status`: شجرة عمل نظيفة، والفرع `main` متزامن مع `origin/main` عند `60059d6`.
- المهمة 0 سليمة: الهوية والاسم و`identifier` وإعداد MSI لم تُلمس.
- لم يُعدَّل أي Backend أو ملف من متجر العالمية، ولم يُضَف أي API بديل أو قاعدة بيانات.

---

## 2. الملفات التي أُنشئت أو عُدّلت

### ملفات جديدة

| المسار | الغرض |
| --- | --- |
| `src/api/client.ts` | العميل المركزي: بناء العنوان، المهلة، الإلغاء، توحيد الأخطاء |
| `src/api/transport.ts` | ناقل `fetch` (الناقل الوحيد في الإنتاج) |
| `src/api/errors.ts` | `ApiError` وتصنيفاته |
| `src/api/types.ts` | أنواع الطلب/الاستجابة الموحدة |
| `src/api/config.ts` | قراءة `VITE_ALALAMIA_API_*` والتحقق منها |
| `src/api/contracts.ts` | سجل عقود الـ Backend + استبدال مسار المعاملات |
| `src/api/index.ts` | تركيب العميل والخدمات من متغيرات البيئة |
| `src/api/testing/mockTransport.ts` | ناقل وهمي للاختبارات فقط، لا اتصال شبكي |
| `src/services/domainService.ts` | قاعدة الخدمات المرتبطة بسجل العقود |
| `src/services/{orders,products,customers,conversations}.ts` | الخدمات حسب المجال |
| `src/services/index.ts` | `createDomainServices` |
| `src/lib/redaction.ts` | تعتيم الحقول الحساسة وتنقية الروابط |
| `src/lib/logger.ts` | مُسجّل يمرّر كل بياناته عبر التعتيم |
| `src/locales/ar.ts`, `src/locales/en.ts`, `src/locales/index.ts` | بنية الترجمة (87 مفتاحاً في كل لغة) |
| `src/stores/app.ts` | حالة الهيكل: اللغة، اتجاه الواجهة، طي القائمة |
| `src/composables/useI18n.ts` | `t`, `locale`, `direction`, `setLocale` |
| `src/composables/useConnectionState.ts` | وصف صادق لحالة الاتصال |
| `src/composables/useDocumentLocale.ts` | مزامنة `<html lang/dir>` |
| `src/types/navigation.ts`, `src/types/env.d.ts` | أنواع التنقل ومتغيرات البيئة |
| `src/router/index.ts`, `src/router/navigation.ts` | 8 مسارات + مجموعات التنقل |
| `src/layouts/ErpLayout.vue` | الهيكل: RTL + جانبي + علوي + مساحة عمل |
| `src/components/navigation/AppSidebar.vue` | شريط جانبي عربي قابل للطي |
| `src/components/navigation/AppTopbar.vue` | عنوان الصفحة، حالة الاتصال، اللغة |
| `src/components/ui/{PageHeader,EmptyState,ModulePlaceholder}.vue` | مكونات مشتركة |
| `src/modules/{dashboard,orders,products,customers,conversations,marketing,reports,settings}/*Page.vue` | 8 صفحات |
| `tests/setup.ts`, `tests/helpers/renderApp.ts` | تهيئة jsdom وأداة تركيب التطبيق |
| `tests/unit/*.spec.ts` (5 ملفات) | اختبارات الوحدة |
| `tests/component/*.spec.ts` (5 ملفات) | اختبارات الهيكل والتنقل |
| `vitest.config.ts`, `.env.example` | إعداد الاختبارات ونموذج متغيرات البيئة |

### ملفات عُدّلت

| المسار | التغيير |
| --- | --- |
| `src/App.vue` | أصبح يعرض `ErpLayout` + `RouterView` فقط (لا منطق تطبيق) |
| `src/main.ts` | إضافة Vue Router (history hash مناسب لسطح المكتب) |
| `src/stores/app.ts` | استُبدل `sidebarOpen` بـ `sidebarCollapsed` + `locale` + `direction` (لم يكن مستخدماً) |
| `package.json` | إضافة `vue-router`, `vitest`, `@vue/test-utils`, `jsdom`, و`test` / `test:watch` |
| `tsconfig.json` | تضمين `tests/**/*.ts` في فحص الأنواع |
| `tsconfig.node.json` | تضمين `vitest.config.ts` |
| `.github/workflows/ci.yml` | خطوة `npm run test` في وظيفة الواجهة |
| `README.md` | البنية، المسارات، متغيرات البيئة، طبقة الاتصال، الاختبارات |

**لم تتغيّر** إصدارات `vite@5.4.21`, `vue@3.5.46`, `primevue@4.5.5`, `typescript@5.9.3`, ولا أي ملف في `src-tauri/` أو `tauri.conf.json`.

---

## 3. معمارية التنقل

- `src/router/index.ts`: تعريف المسارات و`meta` (`titleKey`, `moduleKey`, `availability`)، مع `createWebHashHistory` لسطح المكتب و`createMemoryHistory` في الاختبارات.
- `src/router/navigation.ts`: تعريف مجموعات القائمة (العمليات / النمو / النظام) وهي المصدر الوحيد لبناء الشريط الجانبي.
- `ErpLayout` تُركَّب مرة واحدة، ويتغيّر المحتوى داخلها عبر `RouterView`، لذلك الشريط الجانبي والحالة لا يُعاد بناؤهما عند التنقل.
- الاتجاه: `dir` يُشتق من اللغة (`ar → rtl`, `en → ltr`) ويُزامَن مع `<html>`، والافتراضي عربي RTL.
- الطي: زر واحد في الشريط العلوي، والعرض 256px ↔ 76px، ويُطوى تلقائياً تحت 1280px (عرض نافذة التطبيق الأدنى 1024px).
- الحالات: لوحة التحكم والإعدادات «متاحة» (تعرض إعداداً حقيقياً فقط)، والوحدات الست الأخرى تعرض شارة «غير متاحة بعد» + «مخطط للتنفيذ» + Empty State، ولا تعرض أي سجل أو رقم أو رسم.

## 4. معمارية عميل API

```
services/{orders,products,customers,conversations}
        ↓ (ContractKey)
api/contracts.ts  ← سجل عقود موثّقة (فارغ حالياً)
        ↓
api/client.ts     ← عنوان، مهلة، إلغاء، تصنيف أخطاء، تسجيل آمن
        ↓
api/transport.ts  ← fetch (الإنتاج)  |  api/testing/mockTransport.ts (الاختبارات)
```

- **عنوان الـ Backend**: من `VITE_ALALAMIA_API_BASE_URL` فقط، مع تحقق http/https وتطبيع الشرطة الأخيرة. إن لم يُضبط يكون العميل `not-configured` ويرفض الطلب قبل أي محاولة شبكة.
- **المهلة**: `VITE_ALALAMIA_API_TIMEOUT_MS` (1000–120000، الافتراضي 15000)، ويمكن تجاوزها لكل طلب.
- **الإلغاء**: `AbortSignal` من المستدعي يُعاد توجيهه إلى `AbortController` داخلي مع مؤقّت المهلة، ويُفرَّق بين `timeout` و`aborted`.
- **الأخطاء**: `ApiError` بأصناف `not-configured | contract | http | network | timeout | aborted | parse` وحقل `status` عند وجود استجابة.
- **العقود**: `VERIFIED_CONTRACTS` فارغ عن قصد، لأن عقود Backend العالمية غير موثّقة في هذا المستودع. أي استدعاء بلا عقد يفشل بـ `kind: "contract"` **قبل** الشبكة؛ ويمكن تمرير سجل عقود صريح في الاختبارات فقط.
- **الخصوصية**: لا تُسجَّل الأجسام ولا الترويسات ولا قيم الاستعلام؛ الروابط تُنقّى من الاستعلام وبيانات الاعتماد، وكل بيانات السجل تمر عبر `redact()`.

## 5. ما تم اختباره فعلياً

`npm run test` → **10 ملفات، 43 اختباراً، كلها ناجحة**.

| المحور | الاختبارات |
| --- | --- |
| التنقل | الانتقال إلى الوحدات الثمانية من الشريط الجانبي، بقاء الهيكل، تطابق عنوان الصفحة والشريط العلوي، تحويل المسار المجهول إلى لوحة التحكم |
| RTL والعربية | `dir="rtl"` على الهيكل و`<html>`، `lang="ar"`، العناوين العربية للعناصر الثمانية |
| اللغة | التحويل إلى الإنجليزية (LTR + ترجمة العناصر والعنوان وحالة الاتصال)، والعودة إلى العربية، والتحويل من صفحة الإعدادات |
| الطي | تصغير الشريط (اختفاء التسميات) وتوسيعه |
| Empty State | الوحدات الست: شارة «غير متاحة بعد» + «مخطط للتنفيذ» + نص Empty State الخاص بكل وحدة، وغياب الجداول ومؤشرات KPI |
| لوحة التحكم | بيانات الهوية وإعداد الاتصال الحقيقي فقط، وغياب أي أرقام تشغيلية |
| الإعدادات | تبديل اللغة، عرض الاتصال، وإعلان صريح أن تسجيل الدخول غير منفَّذ |
| أخطاء API | HTTP 500، فشل شبكة، JSON غير صالح، عنوان غير مضبوط (بدون استدعاء الناقل)، مهلة (مؤقتات وهمية)، إلغاء من المستدعي |
| العقود | السجل فارغ، ورفض الاستدعاءات بلا عقد دون أي طلب، وبناء المسار والاستعلام من عقد صريح، ورفض معامل مسار مفقود |
| الخصوصية | تعتيم كلمات المرور والرموز والترويسات والقيم المتداخلة، وعدم ظهورها في بيانات السجل |
| منع الشبكة | `fetch` مُستبدل ببديل يفشل فوراً في كل الاختبارات، مع تأكيد عدم استدعائه بعد عرض كل الوحدات |

## 6. نتائج الفحوصات

| الأمر | النتيجة |
| --- | --- |
| `npm ci` | ✅ تثبيت نظيف كامل من `package-lock.json` بعد حذف `node_modules` |
| `npm run typecheck` | ✅ بدون أخطاء (الكود + الاختبارات) |
| `npm run test` | ✅ 10 ملفات، 43/43 |
| `npm run build` | ✅ 343 وحدة، `dist/` ≈ 338 kB JS |
| `cargo check --all-targets` | ✅ |
| `cargo test` | ✅ 3/3 |
| `cargo clippy --all-targets -- -D warnings` | ✅ |
| `cargo fmt --check` | ✅ |

## 7. ما لم يُنفَّذ وأسباب التأجيل

1. **تسجيل الدخول وتخزين الرموز**: خارج نطاق المهمة صريحاً.
2. **طلبات API فعلية وربط الطلبات/المنتجات/العملاء/المحادثات**: عقود Backend العالمية غير متوفرة في المستودع ولا في توثيق متاح، والTask يمنع اختراع Endpoints. لذلك بقيت الخدمات عقوداً منطقية فقط.
3. **بيانات أو حسابات تجريبية**: ممنوعة صريحاً.
4. **TanStack Query**: استُخدم فقط للاستعلام الحقيقي الموجود (`app_metadata`)؛ لا استعلامات وهمية.
5. **حفظ اللغة بين الجلسات**: مؤجّل لأن مساحة العمل لا تحتوي طبقة تخزين محلي بعد.

## 8. عقبات حقيقية

1. **غياب عقود الـ Backend**: عولج بتسجيل عقود فارغ + خطأ `contract` صريح، بدلاً من مسارات مُخمّنة.
2. **`jsdom` لا يدعم `matchMedia` ولا `scrollTo`**: أُضيفت بدائل في `tests/setup.ts` حتى تعمل الطبقة المتجاوبة والراوتر.
3. **رمي متزامن من الخدمات**: كانت `call()` ترمي قبل إرجاع Promise، فأُضيف `async` لتصبح الأخطاء رفضاً قابلاً للاختبار.
4. **قيود CSP**: `tauri.conf.json` يقيّد `connect-src` على `'self'` و`ipc:`. عند تفعيل الاتصال الفعلي بالـ Backend ستلزم إضافة النطاق المسموح؛ لم يُعدَّل الآن لأن المهمة تمنع أي طلب حقيقي.
5. **تحقق بصري محدود**: لا واجهة رسومية داخل الحاوية، فتم التحقق من نسخة الإنتاج في المتصفح (عربي RTL، إنجليزي LTR، الطي، الأزرار، Empty States)، وبناء MSI يُتحقق منه في CI على Windows.

## 9. Git و CI

- شجرة العمل كانت نظيفة قبل التغييرات، وبقيت متزامنة مع `origin/main` بعد الدفع.
- **commit المهمة:** `1cadf53` — `feat(shell): add ERP navigation shell and API client foundation`
- **تشغيل GitHub Actions الناجح:** <https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46192497142>
  على الرأس `e3c7831` (يضم commit المهمة + إضافة توثيقية من مسار العمليات).

| Job | النتيجة | دليل |
| --- | --- | --- |
| Frontend (typecheck + build) | ✅ success | سجل CI: `Test Files 10 passed`, `Tests 43 passed` ثم بناء Vite |
| Rust (fmt + clippy + test) | ✅ success | `test result: ok. 3 passed; 0 failed` |
| Windows MSI build | ✅ success | أثر `alalamia-desktop-msi` بحجم 3,631,413 بايت |

ملاحظة: التشغيل الأول (46192218134) أُلغي في وظيفة Windows MSI، ولم يكن فشلاً في البناء؛ دفعة توثيقية متزامنة من مسار العمليات على `main` أطلقت تشغيلاً أحدث، وسياسة `concurrency: cancel-in-progress` ألغت الأقدم. أُعيد التشغيل على الرأس الحالي ونجح بالكامل (الجدول أعلاه).

## 10. الخطوة التالية المقترحة

المهمة 2: تسجيل الدخول وربط أول وحدة عندما يوفّر فريق Backend العالمية عقد API موثّقاً (OpenAPI أو توثيق رسمي)؛ عندها تُسجَّل العقود في `src/api/contracts.ts` دون تغيير بنية العميل.
