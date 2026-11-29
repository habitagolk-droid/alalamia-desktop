# تقرير الفجوات — Backend مقابل متطلبات Desktop

المصدر المرجعي للطلبات: `BACKEND_CONTRACT_REQUESTS.md` و`BACKEND_BINDING_QUEUE.md` في هذا المستودع.
المصدر المرجعي للتنفيذ: `platform-app` المنشور على Hostinger (تم التحقق أن الشجرة لم تتغير: بصمات `routes/api.php`, `app/Services/Auth/OpaqueTokenService.php`, `composer.lock` مطابقة للتدقيق السابق).
تاريخ التدقيق: 2026-11-28.

---

## 0. تصحيح رقمي مهم

| الادعاء | الواقع المقاس |
| --- | --- |
| «87 API route» | **79** عملية API في `routes/api.php` (54 قناة business/auth + 25 management)، فُكّت مجموعاتها آلياً وطابقت الملف سطراً بسطر |
| مسارات الويب | 6 (`/healthz`, `/readyz`, `/`, `/products`, `/admin`, `/store`) + `/up` من Laravel = **86** إجمالاً |
| الفرق (87) | غير قابل للإعادة من هذه الشجرة؛ لا يُبنى عليه قرار |

أيضاً: `app/Http/Requests`, `app/Http/Resources`, `app/Policies` **غير موجودة**. التحقق داخل Controllers، والتنسيق يدوي داخل الاستجابات، والتفويض عبر `AuthorizationService`. لذلك «النواقص» ليست ملفات ناقصة بل غياب طبقة عقود.

---

## 0.b تحديث القرارات (2026-11-28)

| الفجوة | الحالة بعد القرار |
| --- | --- |
| `auth.refresh` غير قابل للاستخدام من webview | **قرار معتمد:** جسم JSON + Rust + WCM ⇒ صار **تغيير Backend مطلوباً** `B1` (لم يعد فجوة مفتوحة) |
| لا صلاحيات في `/auth/me` | **قرار معتمد:** `B2` — توسيع `/auth/me` بصلاحيات محسوبة |
| `BACKEND_OPENAPI.yaml` غير رسمية | **قرار معتمد (Q3):** مسودة مرجعية؛ لا تُرقّى قبل اعتماد + Staging |
| ترتيب البوابات | **قرار معتمد (Q4):** G0→G1→G1-T→G2→G3…G7، وG7 مُدمج في G1-T |

التفصيل: `CONTRACT_DECISIONS.md` · قوائم التغيير: `../../BACKEND_CHANGES_REQUIRED.md` و`../../DESKTOP_CHANGES_REQUIRED.md`.

## 1. مطابقة المتطلبات (Requirement → Gate)

| Requirement (من Desktop) | Backend implementation | Evidence | Gap | Desktop impact | Gate |
| --- | --- | --- | --- | --- | --- |
| عنوان HTTPS للخدمة | `https://dimgrey-scorpion-677949.hostingersite.com/api` | فحص حيّ: 401 JSON صحيح | لا يوجد عنوان staging | لا يمكن اختبار أي عقد قبل staging | **G0** |
| مستند OpenAPI | لا يوجد | بحث في المستودع: لا `openapi|swagger` | استُخرجت مواصفة بديلة `BACKEND_OPENAPI.yaml` (79 عملية، كل `$ref` محلول) | لا توليد أنواع آلي بإذن المالك | **G0** (يحتاج اعتماداً) |
| ترويسة المصادقة | `Authorization: Bearer <opaque>` | `AuthenticatePlatformChannel::handle` | — | مطابق للمطلوب | G1 |
| `auth.login` | `POST /v1/auth/login` `{email|username, password}` → `{access_token, token_type, expires_at, channel, user}` | `PlatformAuthController::issue` + 3 اختبارات | الشكل يختلف عن المثال المقترح في طلب Desktop (`refresh_expires_at`, `session.permissions`) | يحتاج محوّل نوع في Desktop | G1 |
| `auth.session` (هوية + صلاحيات) | `GET /v1/auth/me` → `{data:{id,name,email}}` | Controller + `test_me_returns_only_the_token_owner` | **لا `permissions[]`، لا `expires_at` (العميل يعرفها من `login`)** | لا يمكن بناء حارس مسارات؛ `routeAccess` يبقى غير مربوط | G2 |
| `auth.refresh` | `POST /v1/auth/refresh` — كوكي `platform_refresh_token` فقط | `OpaqueTokenService::refresh` + 3 اختبارات | **لا يقبل رمز التجديد في الجسم**؛ CORS `*` بلا `Allow-Credentials`؛ SameSite=Lax | webview لا يستطيع التجديد ⇒ جلسة 10 دقائق فقط | **G1** (قرار) |
| `auth.logout` | `POST /v1/auth/logout` → `{data:{signed_out:true}}` + حذف كوكي | `test_logout_revokes_the_session_and_clears_the_refresh_cookie` | لا يدعم إبطال كل الأجهزة (يبطل الجلسة الحالية فقط) | مطابق كافٍ | G1 |
| دلالة 401/403 | 401 `{message}` / 403 `{error:{code:"forbidden"}}` | فحص حيّ للـ401 + كل Controllers للـ403 | غلافان مختلفان | التصنيف بالـstatus أولاً — مطابق لتصميم `errors.ts` | G1 |
| غلاف أخطاء موحد + `request_id` | ثلاثة أغلفة + `X-Correlation-ID` اختياري يعاد في بعض الردود فقط | `routes/api.php` + Controllers | لا `request_id` موحد | يحتاج تعامل متعدد الأشكال | G0/G1 |
| حدود المعدل | login 6/min، refresh 20/min، business 240/min، management 120/min | `routes/api.php` + `ApiHardeningTest` | لا `Retry-After` موثق | backoff يدوي | G1 |
| تعداد الصلاحيات | 18 مفتاحاً في `StoreRoleSeeder`، ويُعرض في `/v1/management/permissions` (قناة management) | Seeder + Controller | **لا مسار على قناة business** | لا تعداد للجلسة | **G2** |
| خريطة الوحدة → الصلاحية | `orders.read/manage`, `customers.*`, `products.read`, `conversations.*`, `campaigns.*`, `notifications.*`, `integrations.*`, `reports.read`, `members.read`, `ai.use` | Controllers (سلسلة `allows(...)`) | `platform.ops.read` للـmanagement health فقط | جاهزة نظرياً، ناقصة التسليم | G2 |
| `orders.list` | `GET /v1/business/stores/{store}/orders?status&search&per_page&page` | `StoreOrdersController::index` + 6 اختبارات | `search` على `number` فقط؛ لا فلتر تاريخ/عميل؛ `page_size` اسمه `per_page` | جدول ممكن بلا بحث حر | **G3** |
| `orders.detail` | `GET .../orders/{order}` مع `items[]` | Controller + migration | لا شحن/خصم/ضريبة/سجل زمني | صفحة طلب محدودة بحقول حقيقية | G3 |
| المال بوحدات صغرى | **سلاسل عشرية** `"1234.00"` + `currency` (3) | migration `decimal(12,2)` + `present()` | مخالف لمتطلب G7 في طلب Desktop | يحتاج محوّل عرض في Desktop أو تعديل عقد | G3 (قرار) |
| `products.list` | `GET .../products?page&per_page` ↦ بوابة Alalamia | Connector + 18 اختباراً | **سقف 100**، لا تفاصيل، لا فئات/مخزون، `currency` قد تكون null | كتالوج ناقص | **G4** |
| `customers.list` | `GET .../customers?search&status&group_id&per_page` | Controller + 8 اختبارات | بحث LIKE بلا توحيد عربي؛ `phone` غير مطبّع دولياً؛ لا `city` ولا عدد طلبات | دليل عملاء ممكن، بحث عربي محدود | **G5** |
| `customers.detail` | `GET .../customers/{customer}` + groups + آخر 20 محادثة | Controller | لا عدد طلبات محسوب | بطاقة عميل بلا إحصاء | G5 |
| الترقيم | `data` + `meta{current_page,per_page,total,last_page}` (المنتجات: `page` بدل `current_page`) | كل Controllers | شكلان مختلفان؛ لا `sort`؛ لا cursor | `PaginationBar` تحتاج محوّلين | **G6** |
| البحث العربي (توحيد الألف/التاء/التشكيل) | غير موجود: `LIKE %q%` خام | Controllers | لا توحيد ولا collation مخصص | البحث يبقى معطّلاً (`searchEnabled=false`) | G6 |
| الإصدار `/v1` | موجود في المسار | `routes/api.php` | لا سياسة deprecation | مقبول | G0 |
| Windows Credential Manager | خارج Backend | — | يحتاج تنفيذ في Tauri | لا علاقة بالخادم | **G7** |
| الأجهزة (Devices) | خدمة + 5 اختبارات، **بلا مسار HTTP** | `DeviceControlPlaneService` + لا Route | لا واجهة | غير قابل للاستهلاك | MISSING |
| الحملات/الإشعارات الخارجية | داخلية فقط؛ الخارجية مرفوضة؛ لا cron | 15 اختباراً + `crontab -l` = 0 | لا إرسال مجدول حقيقي | تبقى معطّلة | BLOCKED |

---

## 2. تصنيف النتائج (بأدلة)

> مستوى الدليل لكل صف هنا **E1 (مرصود من الكود والمصدر)**؛ ومستوى E2 يقتصر على فحوص صحة المواصفة والروابط؛ ولا يوجد صف بمستوى **E3** لغياب Staging. راجع `README.md` §مستويات الدليل.

| الوحدة/القدرة | التصنيف | الدليل |
| --- | --- | --- |
| `auth.login` (business) | VERIFIED | كود + 3 اختبارات + نمط أخطاء موحد |
| منع تسريب وجود الحساب | VERIFIED | `test_login_rejects_a_wrong_password_and_an_unknown_email_identically` |
| تدوير رمز التجديد | VERIFIED | `test_refresh_rotates_both_tokens_and_keeps_the_same_session` |
| كشف إعادة الاستخدام | VERIFIED | `test_reusing_a_rotated_refresh_token_revokes_the_family_and_the_session` |
| انتهاء رمز الوصول | VERIFIED | `test_expired_access_token_is_rejected` |
| فصل قنوات business/management | VERIFIED | `test_management_channel_tokens_are_rejected_by_the_business_guard` |
| `auth.refresh` من عميل أصلي | **BLOCKED** | كوكي فقط + `Allow-Credentials` غائب + SameSite=Lax |
| صلاحيات الجلسة | **MISSING** | `/auth/me` بلا `permissions` |
| عزل المستأجر/المتجر | VERIFIED | `AuthorizationService` + 5 اختبارات عزل صريحة |
| حدود المعدل على كل المسارات | VERIFIED | `ApiHardeningTest::test_every_business_and_management_route_is_rate_limited` |
| قفل الحساب / MFA | **MISSING** | لا كود، لا اختبار |
| الطلبات (قراءة/كتابة) | VERIFIED | 6 اختبارات، منها حساب الإجمالي في الخادم وانتقالات الحالة |
| العملاء والمجموعات | VERIFIED | 8 اختبارات |
| المحادثات والرسائل | VERIFIED | 9 اختبارات + `ConversationServiceLayerTest` |
| المنتجات | **PARTIAL** | 18 اختباراً لكن السقف 100 ولا تفاصيل |
| الحملات | VERIFIED منطقياً / **BLOCKED** تشغيلياً | 10 اختبارات، بلا cron |
| الإشعارات | VERIFIED (داخلي) / MISSING (خارجي) | 5 اختبارات + رفض القناة الخارجية |
| التقارير + CSV | VERIFIED | `ReportsApiTest` 7 + `StoreReportsDetailTest` 4 |
| المزامنة | VERIFIED (سجل) / PARTIAL (كتالوج) | 7 اختبارات؛ لا يخزّن منتجات |
| AI | IMPLEMENTED_UNVERIFIED | اختبارات بـ`Http::fake` فقط |
| الأجهزة | MISSING (HTTP) / IMPLEMENTED_UNVERIFIED (خدمة) | لا Route |
| النشر بمصدر معروف | **BLOCKED** | لا `.git`، تواريخ متطابقة، لا سكربت نشر |

---

## 3. مقارنة توصيل المصادقة (Desktop ↔ Backend)

| Desktop اليوم | Backend الفعلي | الفجوة |
| --- | --- | --- |
| `AUTH_OPERATIONS = ['auth.login','auth.refresh','auth.me','auth.logout']` | متوفرة كلها بمسارات | مطابقة أسماء، مختلفة أشكال |
| `AUTH_CONTRACTS = {}` و`AUTH_RUNTIME_ENABLED = false` | — | يبقى مغلقاً: لا يفتح |
| `src/api/client.ts` يستخدم `globalThis.fetch` | CORS `*` بلا credentials | Bearer يعمل، الكوكي لا |
| `sessionVault` يخطط لـCredential Manager | رمز وصول 10 دقائق فقط | refresh مطلوب للاستمرارية |
| `routeAccess` ينتظر `meta.permission` | لا تعداد صلاحيات للجلسة | لا يمكن ربط أي مسار بصلاحية |

---

## 4. تكامل Alalamia — أجوبة المرحلة الخامسة

| السؤال | الجواب |
| --- | --- |
| مصدر المنتجات | `https://alalamia.shop/platform-integration.php` عبر `AlalamiaProductConnector` |
| هل القراءة HTTPS؟ | نعم، مع تثبيت العنوان حرفياً وتعطيل إعادة التوجيه |
| هل العملاء مرتبطون ببيانات المتجر؟ | **لا** — العملاء محليون في المنصة (`customers` table)، لا مزامنة عملاء |
| هل توجد مزامنة حقيقية؟ | مزامنة منتجات فقط، وتسجّل `integration_sync_run` + audit؛ **لا تخزّن كتالوجاً** |
| هل توجد كتابة إلى المتجر؟ | لا. كل الاتصالات `GET` فقط |
| حدود موثقة | لا توثيق رسمي؛ الشكل مستنتج من الكود (limit/offset, `products[]`, `total_size`) |
| ما يستخدم `Http::fake` | `StoreProductsApiTest`, `IntegrationSyncTest`, `ProductListExternalIntegrationTest`, `StoreIntegrationOutboxTest`, `StoreIntegrationTransitionTest`, `ConversationServiceLayerTest`, `AiGatewayTest`, `AiGatewayResilienceTest`, `AlalamiaGatewayBoundaryTest`, `AlalamiaProductConnectorTest` |
| ما لم يُختبر على Staging | كل استدعاء خارجي حقيقي (بوابة المنتجات، مزوّدو AI)، وقناة الإشعار الخارجية، والجدولة |

---

## 5. قرار التنفيذ (المرحلة العاشرة)

1. **هل Backend مناسب لتشغيل Desktop؟** جزئياً: نموذج المصادقة والعزل ناضجان، لكن **دورة الجلسة لا تعمل من عميل أصلي** و**الصلاحيات غير متاحة للجلسة**، وهذا يمنع أي تجربة مستخدم حقيقية.
2. **وحدات جاهزة للربط:** الطلبات (قراءة)، العملاء + المجموعات (قراءة)، المحادثات (قراءة)، الأعضاء، دليل المتاجر، التقارير (ملخص + CSV)، حالة المزامنة وسجلاتها، الصحة.
3. **وحدات تحتاج إصلاحاً:** المصادقة من عميل أصلي، إتاحة الصلاحيات، المنتجات (سقف/تفاصيل)، توحيد الترقيم والأخطاء، الجدولة (cron)، الأجهزة (لا مسار).
4. **هل يمكن فتح G0؟** **لا** بعد: G0 يحتاج مصدر الكود وcommit النشر + OpenAPI معتمد + Staging. المواصفة المستخرجة جاهزة للمراجعة، لكنها ليست اعتماداً.
5. **ما المطلوب لفتح G1؟** (أ) قرار آلية refresh (Tauri HTTP أو رمز في الجسم)، (ب) تثبيت عمر الرمز وسياسة الإبطال كتابةً، (ج) توقيع دلالة 401/403، (د) حدود المعدل موثقة مع `Retry-After`.
6. **ما يمنع تفعيل المصادقة:** ثلاثة أمور فقط: **refresh**، **تعداد صلاحيات الجلسة**، **Staging لاختبار دورة الجلسة (G1-T)**. لا شيء آخر في المصادقة نفسها ناقص.
7. **ما يجب أن يبقى معطلاً:** كل كتابة (طلبات/عملاء/مجموعات/محادثات)، الإرسال بكل أنواعه، الحملات، الإشعارات، المزامنة، AI، التقارير CSV، وكل `management`.
8. **خطة التنفيذ بأقل مخاطرة:** P0 قرارات (refresh, صلاحيات, OpenAPI, staging) → P1 قراءة العملاء والطلبات (أعلى قيمة/أقل مخاطرة) → P2 المحادثات والتقارير → P3 المنتجات → P4 الجلسة الكاملة (G1-T) → P5 كتابة محدودة بمفاتيح.
9. **ملفات Desktop التي ستتغير عند كل بوابة:**

| البوابة | ملفات Desktop |
| --- | --- |
| G0 | `src/api/contracts.ts`, `docs/backend-audit/*` (مرجع), `src-tauri/tauri.conf.json` (CSP لأصل الخادم) |
| G1 | `src/api/contracts/auth.ts`, `src/auth/authService.ts`, `src/auth/sessionVault.ts`, `src/stores/session.ts`, `src/modules/auth/LoginPage.vue` (جديد) |
| G1-T | `src/auth/runtime.ts` (تفعيل), `src/auth/sessionVault.ts`, `tests/*session*` |
| G2 | `src/auth/permissions.ts`, `src/router/index.ts`, `src/auth/routeAccess.ts`, `tests/unit/routeAccess*` |
| G3 (Orders) | `src/queries/useOrdersResource.ts`, `src/modules/orders/*`, `src/locales/{ar,en}.ts` (مع العمليات) |
| G4 (Products) | `src/queries/useProductsResource.ts`, `src/modules/products/*` |
| G5 (Customers) | `src/queries/useCustomersResource.ts`, `src/modules/customers/*` |
| G6 | `src/queries/useListResource.ts`, `src/components/data/ResourceWorkspace.vue`, `PaginationBar` |
| G1-T (يتضمن G7) | `src/auth/sessionVault.ts`, `src-tauri/src/vault.rs` (جديد), `src-tauri/src/auth.rs` (جديد) |

---

## 6. ما لا أطلبه ولا أبنيه الآن

- لا عقود مسجّلة: `VERIFIED_CONTRACTS` و`AUTH_CONTRACTS` تبقى فارغة.
- لا تعديل على Backend أو `.env` أو قاعدة البيانات.
- لا صفحات ولا أنواع بلا مستهلك حقيقي.
