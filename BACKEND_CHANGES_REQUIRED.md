# تغييرات Backend المطلوبة — قائمة تنفيذ مرتّبة

المرجع: `docs/backend-audit/CONTRACT_DECISIONS.md` (Q1–Q4) والتدقيق في `docs/backend-audit/`.
الحالة: **طلب تغيير، لا تنفيذ**. لم يُعدَّل أي ملف على الخادم، ولم يُشغَّل أي أمر تغييري.
القاعدة: كل بند يحتاج **موافقة مالك Backend** صراحةً قبل الكتابة، و**دليلاً من Staging** قبل اعتباره عقداً.

---

## 0. كيف تُقرأ القائمة

| العمود | المعنى |
| --- | --- |
| الحالة | `PENDING_APPROVAL` = لم يُعتمد بعد · `APPROVED` = معتمد تنفيذياً · `BLOCKED` = ينتظر بيئة/قراراً خارجياً |
| الملفات | مسارات متوقعة داخل `platform-app` (تأكيد فعلي عند التنفيذ) |
| الاختبار | اسم ملف الاختبار المقترح في `tests/Feature` |
| يفتح | البوابة التي يفتحها في Desktop |

**ملاحظة صدق:** كل شكل JSON أدناه **مقترح**، وما لم يُعتمد يبقى مقترحاً. لا يُستهلك في Desktop قبل Staging.

---

## 1. B1 — رمز التجديد في الجسم (Q1) — الحالة: PENDING_APPROVAL (حرج)

**المشكلة:** رمز التجديد يُصدر ويُقرأ **كوكي HttpOnly** فقط (`PlatformAuthController::refreshCookie`), وCORS يُرجع `*` بلا `Allow-Credentials` ⇒ عميل Desktop لا يستطيع التجديد.

**المطلوب (أحد الخيارين؛ يختار المالك واحداً):**

| الخيار | الوصف | الأثر على الويب |
| --- | --- | --- |
| **B1-a (مفضّل)** | إضافة `refresh_token` إلى جسم استجابة `POST /auth/login`، وقبول `{refresh_token}` في جسم `POST /auth/refresh` كبديل للكوكي | يبقى الكوكي كما هو؛ لا كسر |
| **B1-b** | مسار منفصل `POST /auth/refresh/token` يقبل الجسم فقط | إضافة سطح API |

**شكل مقترح (يحتاج اعتماداً):**

```http
POST /api/v1/auth/login
{ "email": "user@example.com", "password": "•••" }

200 OK
{
  "access_token": "…",
  "token_type": "Bearer",
  "expires_at": "2026-11-28T21:00:00Z",
  "refresh_token": "…",
  "refresh_expires_at": "2026-12-28T21:00:00Z",
  "channel": "business",
  "user": { "id": "…", "name": "…", "email": "…" }
}

POST /api/v1/auth/refresh
{ "refresh_token": "…" }

200 OK
{ "access_token": "…", "token_type": "Bearer", "expires_at": "…", "refresh_token": "…", "refresh_expires_at": "…" }
```

**ما يجب ألا يتغيّر:** التدوير، كشف إعادة الاستخدام، إبطال العائلة والجلسة — كلها موجودة ومختبرة في `OpaqueTokenService`، ويجب أن تبقى كما هي.

**التزام على العميل لا على الخادم (Q1):** رمز الوصول يبقى في ذاكرة العملية فقط، ورمز التجديد في Windows Credential Manager عبر Rust؛ ولا يُكتب أي منهما في `localStorage` أو `sessionStorage` أو ملف، ولا يظهر أي منهما في سجلات.

**الملفات المتوقعة:** `app/Http/Controllers/Api/V1/PlatformAuthController.php`، `app/Data/IssuedTokenPair.php` (ليس ضرورياً)، `app/Services/Auth/OpaqueTokenService.php` (بلا تغيير منطقي).

**الاختبارات المطلوبة:**

| الاختبار | يثبت |
| --- | --- |
| `auth_login_returns_refresh_token_in_body_when_asked` | تسليم الرمز في الجسم بلا كوكي |
| `auth_refresh_accepts_body_token_and_rotates` | تسجيل جسم + تدوير |
| `auth_refresh_rejects_reused_body_token_and_revokes_family` | كشف إعادة الاستخدام من الجسم |
| `auth_refresh_still_accepts_cookie_for_web` | لا كسر للويب |
| `auth_refresh_body_and_cookie_are_mutually_documented` | سلوك محدد عند إرسال الاثنين |

**يفتح:** G1 → G1-T. **بدونه لا مصادقة في Desktop.**

---

## 2. B2 — صلاحيات الجلسة في `/auth/me` (Q2) — الحالة: PENDING_APPROVAL (حرج)

**المشكلة:** `/auth/me` يعيد الهوية فقط؛ لا مسار على قناة business يعيد تعداد الصلاحيات (الموجود في `/management/permissions` قناة أخرى).

**المطلوب:** توسيع الاستجابة لحساب الصلاحيات الفعلية عبر `AuthorizationService` لنطاق (المستخدم × المستأجر × المتجر).

**شكل مقترح (يحتاج اعتماداً):**

```http
GET /api/v1/auth/me
Authorization: Bearer <token>

200 OK
{
  "data": {
    "id": "…",
    "name": "…",
    "email": "…",
    "channel": "business",
    "permissions": ["orders.read", "customers.read", "reports.read"],
    "scopes": [
      {
        "store_id": "01H…",
        "tenant_id": "01H…",
        "permissions": ["orders.read", "customers.read"]
      }
    ]
  }
}
```

**قواعد ملزمة:**
1. الأسماء **من جدول `permissions` فقط** (18 مفتاحاً حالياً: `ai.use`, `campaigns.read/manage`, `conversations.read/reply/assign/manage`, `customers.read/manage`, `integrations.read/manage`, `members.read`, `notifications.read/manage`, `orders.read/manage`, `products.read`, `reports.read`).
2. لا `*` ولا wildcard، ولا أسماء مشتقة من اسم الدور.
3. الحساب يحترم `revoked_at` و`expires_at` و`status` كما في `AuthorizationService::allows`.
4. جلسة business **لا** ترى صلاحيات platform.
5. عند سحب صلاحية أثناء جلسة قائمة: الطلب التالي على المورد يُرجع 403، و`/auth/me` يعكس الوضع الجديد.

**الملفات المتوقعة:** `app/Http/Controllers/Api/V1/PlatformAuthController.php`، `app/Services/Authorization/AuthorizationService.php` (دالة قراءة جديدة)، `app/Services/Management/AccessDirectoryService.php` (مصدر التعداد).

**الاختبارات المطلوبة:**

| الاختبار | يثبت |
| --- | --- |
| `me_lists_only_permissions_the_user_actually_holds` | لا صلاحيات زائدة |
| `me_returns_store_scoped_permission_map` | العزل بين المتاجر |
| `me_never_returns_management_permissions_to_business_channel` | فصل القنوات |
| `me_reflects_a_revoked_role_immediately` | السحب الفوري |
| `me_returns_empty_permissions_for_a_member_without_roles` | الحالة الفارغة (لا اختراع) |

**يفتح:** G2 (وبالتالي G3–G5).

---

## 3. B3 — توثيق CORS وسياسة الكوكي — الحالة: PENDING_APPROVAL

**المطلوب:** توثيق صريح لـ: الأصول المسموحة، `Allow-Credentials`، `SameSite`، ومصير الكوكي للعملاء الأصليين.
**لا** يُطلب فتح CORS للجميع؛ بل تثبيت سلوك مكتوب مع قرار Q1 (Bearer + جسم) بحيث لا يعتمد Desktop على CORS-credentials.
**الملفات:** `config/cors.php` (غير موجود اليوم) أو `bootstrap/app.php`، `docs/` في Backend.
**الاختبارات:** `cors_preflight_matches_documented_origins`, `cors_does_not_enable_credentials_with_wildcard`.

---

## 4. B4 — اعتماد المواصفة وبيئة Staging (Q3/Q4) — الحالة: BLOCKED

| المطلوب | التفصيل |
| --- | --- |
| مستودع المصدر + commit المنشور | غير معروف من الخادم (لا `.git`) |
| مراجعة `BACKEND_OPENAPI.yaml` | تصحيح أي انحراف ثم اعتماد رسمي |
| بيئة Staging | عنوان HTTPS مستقل + بيانات غير إنتاجية + نفس الإصدار |
| حدود المعدل موثقة | جدول + `Retry-After` على 429 |

**يفتح:** G0. **بدونه لا تُفتح G1 أصلاً** (قرار Q4).

---

## 5. بنود مؤجلة (لا تُطلب الآن)

| # | البند | لماذا الآن لا | البوابة |
| --- | --- | --- | --- |
| B5 | توحيد غلاف الأخطاء (`{error:{code,message,request_id}}`) | يحتاج قراراً وتغييراً واسعاً؛ يمكن التعامل مع الثلاثة حالياً | G1+ |
| B6 | `Retry-After` وترويسات الحدود | تحسين تشغيلي لا يحجب | G1+ |
| B7 | توحيد الترقيم (`page`/`current_page`) وإضافة `sort` | يحجب G6 فقط | G6 |
| B8 | تطبيع البحث العربي (ألف/تاء/تشكيل/تطويل) | يحتاج قرار منتج + فهرس | G6 |
| B9 | المنتجات: رفع سقف 100، تفاصيل، مخزون، فئات | يحتاج بوابة Alalamia | G4 |
| B10 | جدولة `outbox`/`campaigns`/`notifications` (cron) | قرار تشغيلي على Hostinger | لاحقاً |
| B11 | المال بوحدات صغرى بدل السلاسل العشرية | قرار عقد؛ يمكن التعامل في العميل | G3 |
| B12 | مسارات الأجهزة (Devices) | لا حاجة الآن | لاحقاً |
| B13 | `Idempotency-Key` للكتابة | الكتابة مؤجلة | لاحقاً |

---

## 6. ما يحتاج موافقة مالك Backend (ملخص)

| البند | الموافقة على ماذا |
| --- | --- |
| B1 | تسليم رمز التجديد في الجسم + قبوله في الجسم، مع إبقاء الكوكي للويب |
| B2 | توسيع `/auth/me` بالصلاحيات وخريطة النطاق |
| B3 | توثيق CORS وسياسة الكوكي |
| B4 | اعتماد المواصفة + توفير Staging + تحديد مستودع المصدر وcommit النشر |
| B5–B13 | قرار «الآن أو لاحقاً» لكل بند |

## 7. ما يمكن تنفيذه محلياً بلا موافقة

لا شيء من البنود أعلاه. كلها تمسّ كود Production. ما يمكن محلياً هو **التحضير**: مسودات الاختبارات المذكورة، ومراجعة الشكل المقترح مقابل `BACKEND_OPENAPI.yaml` — بلا تشغيل ولا نشر.
