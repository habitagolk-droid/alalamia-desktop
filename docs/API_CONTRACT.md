# عقد تكامل Backend — Desktop ↔ platform-core

المصدر: `habitagolk-droid/platform-core` على الفرع `build/full-system` (commit `c87dbc4`)،
تم التحقق منه بتشغيل نسخة محلية فعلية (Laravel 12 + SQLite) واستدعاء كل مسار عبر HTTP
يوم 2026-12-01. السكربت القابل لإعادة التشغيل: `scripts/verify-backend-integration.mjs`.

كل عقد مسجَّل في `src/api/contracts.ts` يحمل حقل `source` يسمّي المتحكم/المسار الذي أُخذ منه.
لا يوجد أي مسار مُخمَّن.

## قناة العملاء (business)

كل المسارات تحت `/api/v1/business/stores/{store}/...` وتتطلب:

- `Authorization: Bearer <access_token>` (رمز Business channel).
- عضوية المتجر في `memberships.stores`، وإلا 404 `store_not_found`.
- صلاحية محددة لكل عملية (يرفضها الخادم بـ 403).

| العملية | الطلب | ملاحظات الاستجابة |
| --- | --- | --- |
| `stores.list` | `GET /v1/business/stores` | `{ data: [{ id, tenant_id, name, slug }] }` |
| `members.list` | `GET .../stores/{store}/members` | `{ data: [{ id, name, email, roles[] }], meta }` |
| `customers.list` | `GET .../customers` | `{ data: [...], meta }` — يدعم `search`، `status`، `per_page` |
| `customers.detail` | `GET .../customers/{customer}` | `{ data: {...} }` |
| `orders.list` | `GET .../orders` | `{ data: [{ id, number, status, currency, total, customer_id, placed_at }], meta }` |
| `orders.detail` | `GET .../orders/{order}` | `{ data: {...} }` |
| `products.list` | `GET .../products` | 404 `store_integration_unavailable` حتى ربط المتجر بتكامل المتجر |
| `notifications.list` | `GET .../notifications` | `{ data: [{ id, subject, channel, status, campaign_id, deliveries_count, dispatched_at }], meta }` |
| `conversations.list` | `GET .../conversations` | `{ data: [{ id, channel, customer_ref, customer_name, status, priority, assigned_user_id, last_message_at }], meta }` |
| `conversations.detail` | `GET .../conversations/{conversation}` | `{ data: { ..., messages: [{ id, author_type, author_user_id, body, visibility, created_at }] } }` |
| `conversations.reply` | `POST .../conversations/{conversation}/messages` | 201 + `{ data: { id, author_type: "agent", body, conversation_status } }` |
| `conversations.assign` | `POST .../conversations/{conversation}/handoff` | 200 + محادثة محدَّثة (`assigned_user_id`) |
| `conversations.close` | `POST .../conversations/{conversation}/close` | 200 + محادثة محدَّثة |
| `conversations.priority` | `POST .../conversations/{conversation}/priority` | 200 + محادثة محدَّثة |

## المصادقة

| العملية | الطلب | الاستجابة |
| --- | --- | --- |
| `auth.login` | `POST /v1/auth/login` مع `{ email, password }` وترويسة `X-Client-Mode: desktop` | `{ access_token, token_type: "Bearer", expires_at, channel: "business", user, refresh_token, refresh_expires_at }` |
| `auth.me` | `GET /v1/auth/me` | `{ data: { id, name, email, username, channel, roles[], permissions[], memberships: { tenants[], stores[] } } }` |
| `auth.logout` | `POST /v1/auth/logout` | `{ data: { signed_out: true } }` |
| التجديد | `POST /v1/auth/refresh` مع `{ refresh_token }` في الجسم (وليس كوكي) | زوج جديد؛ الرمز القديم يصبح غير صالح |

قواعد أمنية مؤكَّدة عملياً:

- رمز التجديد يُعاد في جسم الاستجابة فقط عند إرسال `X-Client-Mode: desktop`.
- كل تجديد يُدوّر رمز التجديد؛ إعادة استخدام رمز مُدوَّر تُرجع 401 وتُبطل العائلة كاملة.
- `logout` يُبطل الجلسة؛ رمز الوصول يصبح 401 بعدها.
- `refresh` مُقيَّد بـ throttle؛ الاستجابة 429 عند التجاوز.

## شكل الأخطاء (غير موحّد في الـ Backend)

| الحالة | الشكل |
| --- | --- |
| 401 | `{ "message": "Invalid or expired credentials." }` |
| 403 | `{ "message": "..." }` (صلاحية ناقصة) |
| 404 | `{ "error": { "code": "store_not_found" \| "conversation_not_found" } }` |
| 422 | `{ "message": "...", "errors": { "field": ["..."] } }` |
| 429 | `{ "message": "Too Many Attempts." }` |

العميل يصنّف الخطأ من **رمز الحالة** (`src/api/errors.ts`) ولا يعتمد على شكل الجسم، لذلك
اختلاف الأشكال لا يكسر الواجهة. توحيد الأشكال تحسين مقترح للـ Backend وليس شرطاً للتكامل.

## الصلاحيات (22 صلاحية كما يعيدها `/auth/me`)

`ai.use`, `automations.manage`, `automations.read`, `campaigns.manage`, `campaigns.read`,
`conversations.assign`, `conversations.manage`, `conversations.read`, `conversations.reply`,
`customers.manage`, `customers.read`, `integrations.manage`, `integrations.read`,
`members.read`, `notifications.manage`, `notifications.read`, `orders.manage`, `orders.read`,
`products.read`, `reports.read`, `segments.manage`, `segments.read`.

العميل لا يعرّف أي صلاحية بنفسه ولا يمنح افتراضياً؛ يقرأ القائمة من `/auth/me` فقط
(`src/auth/permissions.ts`)، والمسارات تعلن الصلاحية التي تتطلبها في `route.meta.permission`.

## ما لم يُنفَّذ في هذه المهمة

- `conversations.setStatus` / `conversations.setMode` المطلوبة في كتالوج العمليات:
  الـ Backend يوفّر `close` و`priority` فقط، لذا يظهران كعقود ناقصة في لوحة الجاهزية.
- التحديث الصامت للرمز عند 401 أثناء الاستخدام: التجديد يحدث عند الإقلاع فقط؛ انتهاء
  الجلسة أثناء العمل يُعيد المستخدم إلى شاشة الدخول.
