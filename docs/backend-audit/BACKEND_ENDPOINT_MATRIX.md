# مصفوفة المسارات والعقود الفعلية

المصدر: `routes/api.php` + Controllers + Form Requests (لا Form Requests في المشروع؛ التحقق داخل Controllers عبر `$request->validate`) + Resources (لا API Resources؛ الاستجابات مبنية يدوياً) + Middleware + Policies (لا Policies؛ التفويض عبر `AuthorizationService`).

- النسخة الآلية الكاملة لكل العمليات (79) موجودة في [`BACKEND_OPENAPI.yaml`](./BACKEND_OPENAPI.yaml)؛ هذا الملف يشرح السياق والقيود التي لا تعبّر عنها المواصفة وحدها.

- القاعدة: **كل** المسارات تحت `/api/v1` إلا مسارات الويب (`/healthz`, `/readyz`, `/admin`, `/store`, `/products`, `/up`).
- `platform.business` = توكن قناة business صالح. `platform.management` = توكن قناة management.
- كل المسارات (عدا `/up` والويب) محمية بـ`throttle` كما هو مذكور.
- جميع المعرّفات `ULID` (26 حرفاً) ومقيّدة بـ`whereUlid`.

---

## 1. المصادقة (Authentication)

| # | Method | Path | Middleware | صلاحية | الطلب | الاستجابة | أخطاء | القراءة/الكتابة |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | POST | `/auth/login` | `throttle:6,1` | عام | JSON `{email: string(≤255) required, password: string(≤1024) required}` — `email` يقبل البريد **أو** اسم المستخدم | 200 `{access_token, token_type:"Bearer", expires_at(ISO8601), channel:"business", user:{id,name,email}}` + `Set-Cookie: platform_refresh_token` (HttpOnly, path=`/api/v1/auth`, SameSite=Lax, Secure في الإنتاج, 30 يوماً) | 401 `{"message":"Invalid credentials."}` (نفس الشكل للبريد المجهول)؛ 422 تحقّق؛ 429 | كتابة (ينشئ جلسة/رموز) |
| A2 | POST | `/auth/management/login` | `throttle:6,1` | عام | كما A1 | كما A1 لكن `channel:"management"` | كما A1 | كتابة — **خارج نطاق Desktop** |
| A3 | POST | `/auth/refresh` | `throttle:20,1` | كوكي `platform_refresh_token` فقط (لا Bearer) | بلا جسم | 200 `{access_token, token_type, expires_at, user:{id,name,email}}` + كوكي جديد (تدوير) | 401 `{"message":"Invalid or expired credentials."}`؛ 429 | كتابة (استهلاك رمز + إصدار) |
| A4 | GET | `/auth/me` | `platform.business`, `throttle:240,1` | جلسة business | — | 200 `{"data":{id,name,email}}` — **لا صلاحيات** | 401 | قراءة |
| A5 | POST | `/auth/logout` | `platform.business`, `throttle:240,1` | جلسة business | — | 200 `{"data":{"signed_out":true}}` + حذف الكوكي | 401 | كتابة (إبطال جلسة) |

**تفاصيل رمز الوصول:** مبهم، 64 حرفاً hex، مخزّن كـ`sha256`، صلاحية **10 دقائق**، مرتبط بقناة الجلسة.
**تفاصيل رمز التجديد:** مبهم، 64 hex، مخزّن كـ`sha256`، صلاحية **30 يوماً**، عائلة `refresh_token_family` تدور؛ إعادة استخدام رمز مستهلك تُبطل العائلة والجلسة كلها.

---

## 2. المتاجر والأعضاء (Stores & Employees)

| # | Method | Path | صلاحية | الطلب | الاستجابة | أخطاء | ملاحظات |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | GET | `/business/stores` | جلسة business (عضوية نشطة ضمنياً) | — | `{"data":[{id,name,slug}]}` | 401 | لا ترقيم — يُرجع كل متاجر العضو النشطة، مرتبة بالاسم |
| B2 | GET | `/business/stores/{store}/members` | `members.read` (store scope) | — | `{"data":[{id,name,email,roles:[{key,name}]}]}` | 401/403 `forbidden`/404 `store_not_found` | لا ترقيم |

---

## 3. المنتجات (Products) — بوابة خارجية

| # | Method | Path | صلاحية | الطلب | الاستجابة | أخطاء | ملاحظات |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | GET | `/business/stores/{store}/products` | `products.read` | Query: `page` (1..1,000,000، افتراضي 1)، `per_page` (1..100، افتراضي 25). ترويسة اختيارية `X-Correlation-ID` (يُستبدل بقيمة آمنة أو UUID) | 200 `{"data":[{id:"store-product-<id>", name, sku,status,thumbnail_url,price(string),currency,updated_at}], "meta":{page,per_page,total,last_page,correlation_id}}` + `Cache-Control: no-store` | 404 `store_integration_unavailable` (لا تكامل `alalamia_products` بحالة `connected`)؛ 404 `store_not_found`؛ 403 `forbidden`؛ 422 تحقّق؛ 502 `{error:{code,retryable:false},correlation_id}`؛ 503 `{...retryable:true}` | `status` نصّي كما يرد من المتجر؛ لا تفاصيل منتج ولا مخزون ولا فئات |

**أكواد أخطاء البوابة (ظاهرة في العقد):** `invalid_pagination`, `store_credential_missing`, `store_endpoint_invalid`, `store_upstream_timeout` (retryable), `store_upstream_unauthorized`, `store_upstream_unavailable` (retryable), `product_contract_invalid`, `product_pagination_window_exceeded`.

**قيود مثبتة:** العنوان `https://alalamia.shop` حرفياً وإلا `store_endpoint_invalid`؛ إعادة التوجيه معطّلة؛ **سقف 100 عنصر**؛ الجلب الفعلي يتم دائماً بـ`offset=0` و`limit≤100` ثم تقطيع محلي.

---

## 4. العملاء والمجموعات (Customers)

| # | Method | Path | صلاحية | الطلب | الاستجابة | أخطاء |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | GET | `/business/stores/{store}/customers` | `customers.read` | Query: `search` (≤100)، `status` ∈ `active,blocked`، `group_id`، `per_page` (1..100) | `{"data":[{id,name,phone,email,status,...}], "meta":{current_page,per_page,total,last_page}}` | 401/403/404/422 |
| D2 | POST | `/business/stores/{store}/customers` | `customers.manage` | `{name required(190), phone nullable unique-per-store(32), email nullable email(190), notes nullable(2000), status ∈ active,blocked}` | 201 `{"data":{…}}` | 422 (تكرار الهاتف)، 403 |
| D3 | GET | `/business/stores/{store}/customers/{customer}` | `customers.read` | — | `{"data":{…, notes, groups:[{id,name,type}], conversations:[{id,status,channel,last_message_at}] (آخر 20)}}` | 404 `customer_not_found` |
| D4 | PATCH | `/business/stores/{store}/customers/{customer}` | `customers.manage` | نفس حقول D2 جزئياً | `{"data":{…}}` | 404/422/403 |
| D5 | POST | `/business/stores/{store}/customers/{customer}/groups` | `customers.manage` | `{group_id required(40)}` | `{"data":{"attached":true}}` | 404 `group_not_found` |
| D6 | DELETE | `/business/stores/{store}/customers/{customer}/groups/{group}` | `customers.manage` | — | `{"data":{"detached":true}}` | 404 |
| D7 | GET | `/business/stores/{store}/customer-groups` | `customers.read` | — | `{"data":[{id,name,description,type,members(count)}]}` | 403/404 |
| D8 | POST | `/business/stores/{store}/customer-groups` | `customers.manage` | `{name required unique-per-store(120), description nullable(255), type ∈ group,segment}` | 201 `{"data":{id,name,type,members:0}}` | 422 |

**البحث:** `LIKE %…%` على `name` أو `phone` أو `email` (SQL LIKE، بلا توحيد عربي خاص). `phone` فريد لكل متجر.

---

## 5. المحادثات والرسائل (Conversations)

| # | Method | Path | صلاحية | الطلب | الاستجابة | أخطاء |
| --- | --- | --- | --- | --- | --- | --- |
| E1 | GET | `/business/stores/{store}/conversations` | `conversations.read` | Query: `status` ∈ `open,pending,assigned,closed`، `priority` ∈ `low,normal,high,urgent`، `assigned` ∈ `me,unassigned`، `search`(≤100) على `customer_ref`/`customer_name`، `per_page`(1..100) | `{"data":[present(conversation)], "meta":{…}}` | 401/403/404/422 |
| E2 | POST | `/business/stores/{store}/conversations` | `conversations.read` | `{customer_ref required(190), customer_name?, channel ∈ web,whatsapp,instagram,telegram, customer_id? exists:customers,id, priority?, message required(5000)}` | 200 `{"data": present + {ai:{enabled,…}}}` (201? — يعيد 200 في هذا المسار) | 422/403 |
| E3 | GET | `/business/stores/{store}/conversations/{conversation}` | `conversations.read` | — | `{"data": present + messages}` | 404 `conversation_not_found` |
| E4 | POST | `/business/stores/{store}/conversations/{conversation}/messages` | `conversations.reply` | `{body required(≤5000)}` | 201 `{"data":{id, author_type, author_user_id, body, created_at, conversation_status}}` | 409 (محادثة مغلقة)، 404 |
| E5 | POST | `/business/stores/{store}/conversations/{conversation}/handoff` | `conversations.assign` | `{user_id required exists:users,id}` | `{"data": present}` | 422 `validation_failed` (ليس عضواً نشطاً)، 409 |
| E6 | POST | `/business/stores/{store}/conversations/{conversation}/close` | `conversations.reply` | — | `{"data": present}` | 409 |
| E7 | POST | `/business/stores/{store}/conversations/{conversation}/reopen` | `conversations.reply` | — | `{"data": present}` | 409 |
| E8 | POST | `/business/stores/{store}/conversations/{conversation}/request-human` | `conversations.read` | — | `{"data": present}` | 409 |
| E9 | POST | `/business/stores/{store}/conversations/{conversation}/priority` | `conversations.reply` | `{priority required ∈ low,normal,high,urgent}` | `{"data": present}` | 422 |

**`present(conversation)`:** `id, channel, customer_ref, customer_name, status, priority, assigned_user_id, assigned_at, first_response_at, closed_at, customer_requested_human_at, outside_business_hours(bool), ai_last_error, last_message_at, created_at` (كل التواريخ ISO8601 أو `null`).

---

## 6. الطلبات (Orders)

| # | Method | Path | صلاحية | الطلب | الاستجابة | أخطاء |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | GET | `/business/stores/{store}/orders` | `orders.read` | Query: `status` ∈ `pending,confirmed,fulfilled,cancelled`، `search`(≤60) على `number` فقط، `per_page`(1..100) | `{"data":[{id,number,status,currency,total(string decimal),customer_id,placed_at}], "meta":{current_page,per_page,total,last_page}}` | 401/403/404/422 |
| F2 | POST | `/business/stores/{store}/orders` | `orders.manage` | `{number required unique-per-store(32), customer_id?, currency?(3), notes?(2000), items[1..200]:{name required, quantity 1..100000, unit_price ≥0 ≤99999999, product_ref?}}` | 201 `{"data": present}` | 404 `customer_not_found`، 422 |
| F3 | GET | `/business/stores/{store}/orders/{order}` | `orders.read` | — | `{"data": present + {notes, items:[{id,product_ref,name,quantity,unit_price,line_total}]}}` | 404 `order_not_found` |
| F4 | PATCH | `/business/stores/{store}/orders/{order}/status` | `orders.manage` | `{status required ∈ confirmed,fulfilled,cancelled}` | `{"data": present}` | 409 `{error:{code:<contractCode>}}` (انتقال غير مسموح) |

**`present(order)`:** `id, number, status, currency, total(string), customer_id, placed_at`. الإجمالي **يحسبه الخادم** من البنود (`line_total` = quantity × unit_price، و`total` مجموعه) — لا يُقبل إجمالي من العميل.
**العملة الافتراضية:** `YER`. **الترتيب:** `placed_at DESC, id DESC`.

---

## 7. الحملات (Campaigns) — كتابة/أثر خارجي محتمل

| # | Method | Path | صلاحية | الطلب | الاستجابة |
| --- | --- | --- | --- | --- | --- |
| G1 | GET | `/business/stores/{store}/campaigns` | `campaigns.read` | Query: `status` ∈ `draft,scheduled,running,paused,completed,cancelled`، `per_page`(1..100) | `{"data":[present], "meta":{…}}`؛ مرتبة `created_at DESC` |
| G2 | POST | `/business/stores/{store}/campaigns` | `campaigns.manage` | `{name required(160), channel? ∈ internal,email,sms,whatsapp, subject?(190), body?(5000), scheduled_at?, audience?{ids[≤500], group_id, status ∈ active,blocked, created_from, created_to, product_ref}}` | 201 `{"data": present}` (draft) |
| G3 | POST | `/business/stores/{store}/campaigns/preview` | `campaigns.read` | نفس جمهور G2 + `ids` | 200 `{"data":{…}}` (قراءة عملاء حقيقيين) |
| G4 | GET | `/business/stores/{store}/campaigns/{campaign}` | `campaigns.read` | — | `{"data": present}` |
| G5 | PATCH | `/business/stores/{store}/campaigns/{campaign}` | `campaigns.manage` | نفس حقول G2 بلا `required` | `{"data": present}` |
| G6 | POST | `/business/stores/{store}/campaigns/{campaign}/transition` | `campaigns.manage` | `{action required ∈ schedule,pause,resume,cancel,launch}` | `{"data": present}`؛ 409 `{error:{code:<contractCode>}}` |

**`present(campaign)`:** `id,name,status,channel,scheduled_at,launched_at,completed_at,recipients_count,created_at`.
**أثر:** الإطلاق يسلّم على القناة **الداخلية** فقط ويُمنع التكرار (اختبار `launching_delivers_on_the_internal_channel_and_prevents_duplicates`)؛ القنوات الخارجية تُرفض. **لا cron** → لا إرسال مجدول.

---

## 8. الإشعارات (Notifications)

| # | Method | Path | صلاحية | ملاحظات |
| --- | --- | --- | --- | --- |
| H1 | GET | `/business/stores/{store}/notifications` | `notifications.read` | Query: `status` ∈ `draft,pending,sent,partial,failed`، `per_page`(1..100) | `{"data":[present], "meta":{…}}` |
| H2 | POST | `/business/stores/{store}/notifications` | `notifications.manage` | `{subject|template_key (required_without), body (required_without, ≤5000), template_key?(32), variables?, channel? ∈ internal,email,sms,whatsapp, campaign_id?, scheduled_at?, audience?{…}}` | 201 draft + audit |
| H3 | GET | `/business/stores/{store}/notifications/{notification}` | `notifications.read` | — | تفاصيل + عمليات التسليم |
| H4 | POST | `/business/stores/{store}/notifications/{notification}/dispatch` | `notifications.manage` | — | idempotent على القناة الداخلية؛ **القناة الخارجية مرفوضة** |
| H5 | POST | `/business/stores/{store}/notifications/{notification}/retry` | `notifications.manage` | — | إعادة محاولة تسليم |

---

## 9. قنوات الإشعار وقوالبها وإعدادات الخدمة

| # | Method | Path | صلاحية | ملاحظات |
| --- | --- | --- | --- | --- |
| I1 | GET | `/business/stores/{store}/notification-channels` | `notifications.read` | قائمة القنوات وحالتها |
| I2 | PUT | `/business/stores/{store}/notification-channels/{key}` | `notifications.manage` | `key` ∈ `[a-z]+`؛ الجسم `{provider?(64), credential_env?(120, regex ^[A-Z][A-Z0-9_]*$), config?, status? ∈ active,inactive}` — **يكتب إعدادات قناة** (يشير إلى متغيّر بيئة، لا يخزّن المفتاح) |
| I3 | POST | `/business/stores/{store}/notification-channels/{key}/health` | `notifications.manage` | فحص صحة القناة (قد يستدعي مزوّداً) |
| I4 | GET | `/business/stores/{store}/notification-templates` | `notifications.read` | — |
| I5 | PUT | `/business/stores/{store}/notification-templates/{key}` | `notifications.manage` | `key` ∈ `[a-z0-9_-]+`؛ الجسم `{name required(120), channel? ∈ internal,email,sms,whatsapp, subject?, body required(≤5000), variables?[≤50], status?}` |
| I6 | GET | `/business/stores/{store}/service-settings` | `conversations.read` | إعدادات ساعات العمل/الرسائل/AI |
| I7 | PUT | `/business/stores/{store}/service-settings` | `conversations.manage` | `{ai_enabled? bool, ai_provider_key?(40), ai_model_key?(80), ai_system_prompt?(4000), business_hours?[{open:H:i, close:H:i (after open)}], response_target_minutes?(1..10080), timezone?}` |

---

## 10. التقارير (Reports)

| # | Method | Path | صلاحية | الطلب | الاستجابة |
| --- | --- | --- | --- | --- | --- |
| J1 | GET | `/business/stores/{store}/reports/summary` | `reports.read` | `from?`, `to?` (date, `to ≥ from`) | `{"data":{scope:{type:"store",key}, range:{…}, sections:{customers{…,active_now}, conversations{…,open_now}, messages, campaigns, campaign_recipients, notifications, notification_deliveries{…,delivered}, audit_events, orders{per currency}}, service:{…}}}` |
| J2 | GET | `/business/stores/{store}/reports/export` | `reports.read` | `section required ∈ customers,orders,conversations`, `from?`, `to?` | `text/csv; charset=UTF-8` + `Content-Disposition: attachment` + `Cache-Control: no-store, private` |

**ملاحظة صدق:** التقرير يعدّ صفوفاً حقيقية فقط، ولا يقدّر منتجات خارجية (اختبار `the_store_report_does_not_estimate_external_products`).

---

## 11. المزامنة والتكامل (Integrations)

| # | Method | Path | صلاحية | الطلب | الاستجابة |
| --- | --- | --- | --- | --- | --- |
| K1 | GET | `/business/stores/{store}/integrations/status` | `integrations.read` | — | `{"data":{…integrations[{provider,status,updated_at}], credential_present, last_run…}}` |
| K2 | GET | `/business/stores/{store}/integrations/runs` | `integrations.read` | — | `{"data":[…]} (آخر 50)` |
| K3 | POST | `/business/stores/{store}/integrations/sync` | `integrations.manage` | `{resource required ∈ products}` | 200/502 `{"data": present(run)}` — **يكتب** `integration_sync_run` + audit، ولا يخزّن كتالوجاً |

---

## 12. AI

| # | Method | Path | صلاحية | الطلب | ملاحظات |
| --- | --- | --- | --- | --- | --- |
| L1 | POST | `/business/stores/{store}/ai/completions` | `ai.use` | `{provider(40), model(80), messages[1..50]{role ∈ system,user,assistant, content ≤8000}, purpose?}` | يستدعي مزوّداً خارجياً بمفتاح مُعرَّف في المنصة؛ يسجّل الطلب والاستهلاك |
| L2 | GET | `/business/stores/{store}/ai/usage` | `ai.use` | — | ملخص الاستهلاك |

---

## 13. Management (خارج نطاق Desktop — توثيق للاكتمال)

كلها `platform.management` + `throttle:120,1`، وتحتاج صلاحيات platform scope:

| Method | Path | الغرض | نوع |
| --- | --- | --- | --- |
| GET | `/management/tenants` | قائمة المستأجرين | قراءة |
| POST | `/management/tenants` | إنشاء مستأجر | كتابة |
| PATCH | `/management/tenants/{tenant}` | تعديل | كتابة |
| GET/POST | `/management/tenants/{tenant}/stores` | قائمة/إنشاء متجر | قراءة/كتابة |
| PATCH | `/management/tenants/{tenant}/stores/{store}` | تعديل متجر | كتابة |
| PATCH | `/management/tenants/{tenant}/stores/{store}/integration` | ربط تكامل | كتابة |
| GET | `/management/tenants/{tenant}/members` | أعضاء المستأجر | قراءة |
| GET | `/management/users` | مستخدمون | قراءة |
| GET | `/management/roles` | أدوار | قراءة |
| GET | `/management/permissions` | **تعداد الصلاحيات** | قراءة |
| GET | `/management/audit-events` | سجل تدقيق | قراءة |
| GET/PUT | `/management/settings[/{key}]` | إعدادات منصة | قراءة/كتابة |
| GET/POST/PATCH | `/management/ai/providers…`, `/ai/models…` | مزوّدو AI ونماذجهم | قراءة/كتابة |
| GET/PUT | `/management/ai/limits` | حدود الاستهلاك | قراءة/كتابة |
| GET | `/management/ai/requests` | سجل طلبات AI | قراءة |
| GET | `/management/reports/overview` | تقرير المنصة | قراءة |
| GET | `/management/health` | صحة | قراءة |

**تعداد الصلاحيات الحقيقي (18):** `ai.use`, `campaigns.read`, `campaigns.manage`, `conversations.read`, `conversations.reply`, `conversations.assign`, `conversations.manage`, `customers.read`, `customers.manage`, `integrations.read`, `integrations.manage`, `members.read`, `notifications.read`, `notifications.manage`, `orders.read`, `orders.manage`, `products.read`, `reports.read`.

---

## 14. مسارات الويب (غير API)

| Method | Path | الغرض |
| --- | --- | --- |
| GET | `/healthz`, `/readyz` | فحص حياة/جهوزية (JSON) |
| GET | `/up` | فحص Laravel الافتراضي (200) |
| GET | `/products`, `/admin`, `/store` | واجهات ويب قائمة (Blade) — لا تُستخدم من Desktop |

---

## 15. جدول الجاهزية المختصر

| الوحدة | التصنيف | السبب المسيطر |
| --- | --- | --- |
| Auth (login/me/logout) | VERIFIED | اختبارات 12 تغطي التوقيع/التدوير/الإبطال/الانتهاء |
| Auth refresh من عميل أصلي | **PARTIAL/BLOCKED** | كوكي فقط + CORS بلا credentials |
| Permissions للعميل التجاري | **MISSING** | `me` لا يعيدها؛ `/management/permissions` قناة أخرى |
| Stores/Members | VERIFIED | Controller + اختبارات |
| Customers | VERIFIED | 8 اختبارات |
| Conversations | VERIFIED | 9 اختبارات + خدمة |
| Products | **PARTIAL** | بوابة خارجية + سقف 100 + لا تفاصيل |
| Orders | VERIFIED | 6 اختبارات |
| Notifications | VERIFIED (داخلي) / MISSING (خارجي) | القنوات الخارجية مرفوضة |
| Campaigns | VERIFIED (منطق) / BLOCKED (تشغيل) | لا cron |
| Reports | VERIFIED | 11 اختباراً |
| Devices | MISSING (HTTP) | خدمة فقط بلا مسار |
| Integrations | VERIFIED (قراءة) / PARTIAL (كتابة) | sync يكتب run فقط |
| AI | IMPLEMENTED_UNVERIFIED | يحتاج مفاتيح وتكلفة وبيئة اختبار |
