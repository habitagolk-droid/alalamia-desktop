# تدقيق Backend Alalamia — التقرير الرئيسي

التاريخ: 2026-11-28
النطاق: تدقيق **قراءة فقط** (READ-ONLY) للنظام المنشور على Hostinger.
الغرض: تحديد العقود الحقيقية القابلة للنقل إلى تطبيق Windows Desktop، وجاهزية كل وحدة.

> **إخلاء مسؤولية نطاقي:** لم يُنفَّذ أي Migration أو Seeder أو Artisan يغيّر البيانات، ولم يُعدَّل أي ملف إنتاج أو `.env`، ولم تُقرأ قاعدة بيانات متجر Alalamia، ولم يُنفَّذ أي إرسال أو مزامنة. كل الطلبات الشبكية كانت `GET`/`OPTIONS` بلا مصادقة (لتحديد وجود المسار وشكل الخطأ فقط).

---

> **مراجعة ثانية (2026-11-28):** أُعيد التحقق من أن الشجرة المنشورة لم تتغير (بصمات `routes/api.php` و`app/Services/Auth/OpaqueTokenService.php` و`composer.lock` مطابقة)، وأُضيفت مواصفة التنفيذ الكاملة في `BACKEND_OPENAPI.yaml` (79 عملية، كل المراجع محلولة) وتقرير المطابقة في `BACKEND_GAP_REPORT.md`. التصنيفات أدناه لم تتغير.

## 1. ملخص الحكم

| السؤال | الجواب |
| --- | --- |
| هل Backend الحالي قادر على تشغيل تطبيق Desktop؟ | **جزئياً** — قراءة الطلبات والعملاء والمحادثات والتقارير جاهزة تقنياً، لكن **دورة الجلسة غير قابلة للعمل من تطبيق Desktop اليوم** (رمز التجديد في كوكي فقط + CORS `*` بلا credentials)، و**لا يوجد مسار يمنح التطبيق صلاحيات المستخدم** |
| الوحدات الجاهزة للربط الآن | الطلبات (قراءة)، العملاء (قراءة)، المحادثات (قراءة + رد)، أعضاء المتجر، دليل المتاجر، التقارير (ملخص + CSV)، حالة المزامنة وسجلاتها (قراءة)، الصحة |
| الوحدات التي تحتاج إصلاحاً | المصادقة من عميل أصلي (refresh)، إتاحة الصلاحيات، المنتجات (سقف 100 عنصر)، اتساق غلاف الأخطاء، توثيق OpenAPI |
| أهم ما يجب أن يبقى معطّلاً | كل عمليات الكتابة، الحملات والإشعارات والمزامنة وAI، وكل مسار `management` |

**لا يوجد أي عقد مسجَّل في تطبيق Desktop بسبب هذا التدقيق.** التسجيل خطوة لاحقة بعد اعتماد الخطة.

---

## 2. بيئة الإنتاج كما هي فعلياً (مثبتة بالفحص)

| البند | القيمة | الملاحظة |
| --- | --- | --- |
| PHP | 8.3.37 | مطابق لمتطلب `^8.3` |
| Laravel | v13.44.1 (من `composer.lock`) | مطابق `laravel/framework: ^13.17` |
| `APP_ENV` | `production` | — |
| `APP_DEBUG` | `false` | ✅ لا تسريب Stack traces |
| `QUEUE_CONNECTION` | `sync` | المهام تُنفَّذ داخل الطلب؛ لا عامل طابور |
| `CACHE_STORE` / `SESSION_DRIVER` | `file` / `file` | جلسات على القرص |
| `LOG_LEVEL` | `warning` | — |
| حزم المصادقة | لا Sanctum ولا Passport | رموز مبهمة (opaque) مخصّصة |
| متغيرات `ALALAMIA_*` | 6 متغيّرات موجودة (بما فيها رمز الخدمة) | التكامل مُهيّأ في الإنتاج |
| جدولة المهام | **لا توجد إدخالات cron** (`crontab -l` = 0) | `outbox:work`, `campaigns:dispatch-due`, `notifications:dispatch-due` مُعرَّفة لكن غير مجدولة |
| قاعدة البيانات | MySQL | لم تُقرأ أي بيانات |

**عنوان الـAPI:** `https://dimgrey-scorpion-677949.hostingersite.com/api/v1`

فحوصات حيّة (قراءة فقط):

| الطلب | الاستجابة |
| --- | --- |
| `GET /up` | 200 |
| `GET /api/v1/business/stores` | `401 {"message":"Unauthenticated."}` |
| `GET /api/v1/auth/me` | `401 {"message":"Unauthenticated."}` |
| `OPTIONS` من `Origin: tauri://localhost` | 204 مع `access-control-allow-origin: *` وبلا `allow-credentials` |

---

## 3. مصدر الكود وطريقة النشر

| البند | النتيجة | التصنيف |
| --- | --- | --- |
| `.git` داخل `platform-app` | غير موجود | — |
| وجود أي مستودع Git آخر في المسار | لا شيء ظاهر (لا `.git` في الجذر أو `public_html`) | — |
| طريقة النشر | `public_html/index.php` يُقلع `platform-app` من الخارج (front controller خارج مجلد التطبيق)؛ تواريخ كل ملفات التطبيق متطابقة `2026-11-27 01:14` → **رفع أرشيف يدوي**، لا نشر Git/CI | IMPLEMENTED (يدوي) |
| آثار CI/CD | لا `.github`، لا سكربتات نشر، لا `PROGRESS.md`/`HANDOFF.md` | — |
| اسم المستودع الأصلي | **غير قابل للتحديد من الخادم** | BLOCKED — يحتاج إجابة المالك |

**الخلاصة:** النظام مُنشور يدوياً بأرشيف. لا يمكن إثبات تطابق الشجرة المنشورة مع أي commit معروف. أي ربط نهائي يجب أن يُقارن بمستودع مصدر يُحدَّد من المالك (اسمه وcommit النشر).

---

## 4. الوحدات — الجاهزية

التصنيفات المسموحة فقط: `VERIFIED` / `IMPLEMENTED_UNVERIFIED` / `PARTIAL` / `MISSING` / `BLOCKED`.
ملاحظة: `VERIFIED` هنا يتطلب **دليلاً مزدوجاً**: كود التنفيذ + اختبار موجود يثبت السلوك. لم تُشغَّل الاختبارات (التشغيل يكتب ذاكرة مؤقتة على الإنتاج)، لذا اعتمد التصنيف على وجود الاختبار وقراءته. **مستوى الدليل لهذه التصنيفات هو E1 (مرصود) وليس E3 (مُتحقَّق على Staging)** — انظر جدول E0–E3 في [`README.md`](./README.md).

| # | الوحدة | المسارات | التصنيف | ما يثبته |
| --- | --- | --- | --- | --- |
| 1 | Authentication & Sessions | 5 | **VERIFIED** (للويب) / **PARTIAL** (لعميل أصلي) | `PlatformAuthApiTest` (12 اختباراً): توقيع/تدوير/إعادة استخدام/انتهاء/خروج/رفض قناة أخرى |
| 2 | Permissions & Roles | management فقط | **PARTIAL** | التعداد (18 صلاحية) في `StoreRoleSeeder`، والتقييم في `AuthorizationService` + `AuthorizationServiceTest`؛ **لا مسار للعميل التجاري** يعيد صلاحياته |
| 3 | Stores & Employees | 3 | **VERIFIED** (قراءة) | `StoreDirectoryController`, `StoreMembersController` + `StoreMembersApiTest` |
| 4 | Customers & Groups | 8 | **VERIFIED** | `StoreCustomerApiTest` (8 اختبارات، منها بحث/فلترة/عزل متجر) |
| 5 | Conversations & Messages | 9 | **VERIFIED** | `StoreConversationApiTest` (9) + `ConversationServiceLayerTest` |
| 6 | Products & Inventory | 1 | **PARTIAL** | المنتجات تُقرأ حيّاً من بوابة Alalamia بسقف 100؛ لا مخزون ولا تفاصيل ولا متغيرات |
| 7 | Orders | 4 | **VERIFIED** | `StoreOrderApiTest` (6): الإجمالي يُحسب في الخادم، تكرار الرقم، انتقالات الحالة، عزل المتجر |
| 8 | Notifications | 8 | **VERIFIED** (داخلي) / **MISSING** (خارجي) | `StoreNotificationApiTest`: الإرسال الداخلي idempotent، والقنوات الخارجية **مرفوضة** |
| 9 | Campaigns | 6 | **VERIFIED** (منطق) / **BLOCKED** (تشغيل) | `StoreCampaignApiTest` (10)؛ لكن لا cron → لا إرسال تلقائي |
| 10 | Reports | 2 | **VERIFIED** | `ReportsApiTest` (7) + `StoreReportsDetailTest` (4، منها CSV حقيقي) |
| 11 | Devices | **0 مسار** | **MISSING** (HTTP) / IMPLEMENTED_UNVERIFIED (خدمة) | `DeviceControlPlaneService` + 5 اختبارات خدمة، بلا Controller ولا Route |
| 12 | Integrations | 3 | **VERIFIED** (قراءة) / PARTIAL (مزامنة) | `IntegrationSyncTest` (7)، `StoreIntegrationOutboxTest`, `IntegrationConcurrencyTest` |
| 13 | AI Services | 3 | IMPLEMENTED_UNVERIFIED | `AiGatewayTest`, `AiGatewayResilienceTest`؛ يحتاج مفاتيح مزوّد حقيقية + تكلفة |

عدد المسارات المعلنة في `routes/api.php`: **79 عملية** بعد فك المجموعات آلياً: **54** على قناة business/auth و**25** على قناة management. إضافة إلى 6 مسارات ويب و`/up` = 86 إجمالاً. (رقم 87 المتداول غير قابل للإعادة من هذه الشجرة.)

---

## 5. عقود الأخطاء كما هي فعلياً (غير متسقة)

| الحالة | الشكل الفعلي | المصدر |
| --- | --- | --- |
| 401 | `{"message":"Unauthenticated."}` | Laravel default (مُثبت حيّاً) |
| 403 | `{"error":{"code":"forbidden"}}` | كل Controllers التجارية |
| 404 | `{"error":{"code":"store_not_found"｜"order_not_found"｜"customer_not_found"｜"group_not_found"｜"store_integration_unavailable"}}` | Controllers |
| 409 | `{"error":{"code":"<contract_code>"}}` | انتقالات الحالة (طلب/محادثة/حملة) |
| 422 | `{"message":..., "errors":{field:[...]}}` | Laravel validation (مؤكد في اختبارات management) |
| 502/503 | `{"error":{"code":...,"retryable":bool},"correlation_id":...}` | المنتجات والمزامنة |

**النتيجة:** لا يمكن الاعتماد على غلاف واحد. تطبيق Desktop يجب أن يصنّف بالـHTTP status أولاً ثم يقرأ `error.code` إن وُجد. هذا مذكور في متطلبات OpenAPI: يجب توحيده أو توثيقه صريحاً.

---

## 6. الترقيم (Pagination) كما هو فعلياً

| المجموعة | المعاملات | الاستجابة | الحدالأقصى |
| --- | --- | --- | --- |
| الطلبات/العملاء/المحادثات/الأعضاء | `per_page` فقط (لا `page` صريح — صفحة Laravel من `?page=`) | `{"data":[…],"meta":{current_page,per_page,total,last_page}}` | `per_page` ≤ 100 |
| المنتجات | `page`, `per_page` | `{"data":[…],"meta":{page,per_page,total,last_page,correlation_id}}` | `per_page` ≤ 100، `page` ≤ 1,000,000، **وسقف فعلي 100 عنصر** |
| دليل المتاجر/المجموعات/سجلات المزامنة/الحالة | لا شيء | `{"data":[…]}` بلا meta | — |

**سقف المنتجات 100** ليس اختيارياً: `AlalamiaProductConnector` يرفض ما بعده بـ`product_pagination_window_exceeded`. أي شاشة منتجات في Desktop يجب أن تعرض هذا القيد بصدق.

---

## 7. الفروق بين «وجود Route» و«جاهزية الميزة»

| Route موجود | لماذا ليس جاهزاً |
| --- | --- |
| `POST /auth/refresh` | يعمل بالمتصفح فقط: رمز التجديد في كوكي `HttpOnly` على مسار `/api/v1/auth`، وCORS يُرجع `*` بلا `allow-credentials` → لا يمكن إرسال الكوكي من webview |
| `GET /auth/me` | لا يعيد الصلاحيات → لا يمكن لحارس المسارات أن يقرر |
| `GET …/products` | يعتمد على بوابة خارجية إلزامية + سقف 100 + لا تفاصيل منتج |
| `POST …/integrations/sync` | عملية كتابة (تُسجّل run + audit) وتستدعي بوابة خارجية |
| `POST …/campaigns/{c}/transition` | قد ترسل رسائل؛ والأهم: لا cron → لا معنى للتشغيل الآلي |
| `POST …/ai/completions` | يستهلك مزوّداً خارجياً (تكلفة + محتوى العميل) |

---

## 8. تكامل Alalamia (المرحلة الخامسة)

| البند | النتيجة | التصنيف |
| --- | --- | --- |
| مصدر المنتجات الحقيقي | بوابة `https://alalamia.shop/platform-integration.php` (GET مع `limit`/`offset` و`Authorization: Bearer <service token>`) | VERIFIED (كود + اختبارات عقد) |
| مصدر العملاء | قاعدة بيانات المنصة نفسها (`customers` محلية)، ليست مستوردة | VERIFIED (migration + Controller + اختبار) |
| خدمة HTTPS موثّقة | لا يوجد توثيق OpenAPI/عقد مكتوب للبوابة؛ الشكل مستنتج من الكود فقط | MISSING (توثيق) |
| العمليات المدعومة فعلياً | قراءة منتجات فقط (`products`)؛ المزامنة تُسجّل تشغيلاً ولا تخزّن كتالوجاً | VERIFIED |
| ما لا يزال غير متاح | مخزون، تفاصيل منتج، فئات، متغيرات، صور متعددة، تحديث حالة المخزون | MISSING |
| مزامنة فعلية أم سجل اتصال | `sync` يستدعي البوابة ويحصي العناصر، **ولا يكتب كتالوجاً**؛ ثم يُسجّل run + audit | VERIFIED |
| حدود أمنية في التكامل | عنوان البوابة مثبّت حرفياً، إعادة التوجيه معطّلة، رمز الخدمة إلزامي، بيانات وصفية فقط | VERIFIED (`AlalamiaGatewayBoundaryTest`) |

---

## 9. الأجوبة النهائية المطلوبة

1. **هل يمكن تشغيل Desktop؟** نعم لجلسة قصيرة (10 دقائق) وللقراءة، ولا لتجربة مستخدم كاملة: بلا refresh وبلا صلاحيات لا يمكن بناء حارس مسارات حقيقي.
2. **جاهز الآن:** الطلبات، العملاء، المحادثات، الأعضاء، دليل المتاجر، التقارير، حالة المزامنة، الصحة.
3. **يحتاج إصلاحاً:** refresh للعملاء الأصليين، إتاحة الصلاحيات، سقف المنتجات، اتساق الأخطاء، توثيق OpenAPI، الجدولة (cron).
4. **عقود قابلة للنقل الآن:** `auth.login`, `auth.me`, `auth.logout`, `orders.list/show`, `customers.list/show/groups`, `conversations.list/show`, `members.list`, `stores.directory`, `reports.storeSummary`, `integrations.status/runs`.
5. **يبقى معطّلاً:** كل كتابة (إنشاء/تعديل/حالة)، الردود والمحادثات الحيّة، الحملات، الإشعارات، المزامنة، AI، وكل `management`.
6. **اختبارات Staging:** §4 من `BACKEND_AUTH_SECURITY_AUDIT.md` و§5 من `BACKEND_DESKTOP_BINDING_PLAN.md`.
7. **خطة الربط:** `BACKEND_DESKTOP_BINDING_PLAN.md` (5 مراحل، أقل مخاطرة، بمفاتيح تشغيل).

---

## 10. ملفات التدقيق

- `BACKEND_ENDPOINT_MATRIX.md` — كل مسار بعقده الفعلي.
- `BACKEND_AUTH_SECURITY_AUDIT.md` — الجلسة والعزل والحدود والخصوصية.
- `BACKEND_DESKTOP_BINDING_PLAN.md` — خطة الربط المرحلية.
- `BACKEND_OPENAPI_GAPS.md` — النواقص مقابل متطلبات التوثيق.
