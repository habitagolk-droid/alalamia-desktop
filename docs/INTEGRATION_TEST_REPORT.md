# تقرير اختبار التكامل — Desktop 0.2.0 ↔ platform-core

تاريخ التشغيل: 2026-12-01. البيئة: حاوية Linux، Node v24.22.2، npm 12.2.2،
PHP 8.4.27 + Laravel محلي على `127.0.0.1:8000` مع SQLite محلي (بيانات تجريبية محلية فقط،
لا قاعدة إنتاج/staging، ولا بريد/SMS/WhatsApp/FCM حقيقي).

## 1. الاختبار الحي عبر HTTP (22 فحصاً — كلها ناجحة)

السكربت: `scripts/verify-backend-integration.mjs` (لا يحتوي أي سر؛ يقرأ بيانات الدخول من متغيرات البيئة).

```
ALALAMIA_API_BASE_URL=http://127.0.0.1:8000 \
ALALAMIA_TEST_EMAIL=... ALALAMIA_TEST_PASSWORD=... \
node scripts/verify-backend-integration.mjs
```

النتيجة: `22/22 checks passed`

| الفحص | النتيجة |
| --- | --- |
| `POST /v1/auth/login` + رمز تجديد لحالة desktop | PASS |
| `GET /v1/auth/me` (صلاحيات محسوبة + عضويات متاجر: 22 صلاحية) | PASS |
| `GET /v1/business/stores` | PASS |
| `.../conversations` (صفّان) و`.../conversations/{id}` (3 رسائل) | PASS |
| `POST .../messages` (رد) → 201 مع `author_type=agent` | PASS |
| `POST .../handoff` (تعيين) → 200 مع `assigned_user_id` | PASS |
| `.../customers` (3 صفوف) و`.../orders` و`.../notifications` و`.../members` | PASS |
| `.../products` → 404 `store_integration_unavailable` (تدهور متوقع) | PASS |
| 401 لرمز وصول غير صالح، 404 لمتجر غير معروف، 422 لرد فارغ | PASS |
| تجديد الرمز + منع إعادة استخدام رمز مُدوَّر | PASS |
| `logout` ثم رفض رمز الوصول بعده (401) | PASS |

## 2. فحوص الواجهة (Vitest)

```
npm run test
```

النتيجة: **246 اختباراً في 40 ملفاً — كلها ناجحة**، منها اختبارات جديدة:

- `tests/unit/authService.spec.ts`: أجسام الطلبات، ترويسة `X-Client-Mode`، التحقق من شكل الاستجابة،
  وعدم كتابة أي رمز في `localStorage`/`sessionStorage` أو في السجلات.
- `tests/unit/sessionService.spec.ts`: حفظ رمز التجديد فقط، تدويره عند الاستعادة، حذفه عند 401،
  الدخول بدون حفظ عندما يكون المخزن غير متاح، والتنظيف عند الخروج.
- `tests/unit/sessionVault.spec.ts`: تفويض التخزين لأوامر Rust داخل Tauri، والفشل المغلق خارجها،
  وعدم الرجوع أبداً إلى تخزين المتصفح.
- `tests/component/loginPage.spec.ts`: نجاح الدخول، تمييز 401 عن 429، وتعطيل النموذج بلا عنوان Backend.
- `tests/component/conversationsPage.spec.ts`: عرض المحادثات، تحميل التفاصيل والرسائل، وإخفاء
  أزرار الرد/التعيين عند غياب الصلاحية.
- `tests/unit/services.spec.ts`: بناء المسارات حسب المتجر، أجسام الرد، وتحليل المغلفات الحقيقية.

## 3. الأنواع والبناء

| الأمر | النتيجة |
| --- | --- |
| `npm run typecheck` (vue-tsc + tsc strict) | PASS — بلا أخطاء |
| `npm run build` (Vite 5.4.21) | PASS — `dist/` (تحذير حجم حزمة فقط) |
| `cargo check` (src-tauri) | PASS |
| `cargo test` (src-tauri) | PASS — 6 اختبارات |
| `npm run tauri build -- --bundles msi` | PASS على `windows-latest` — أثر `alalamia-desktop-msi` بحجم 3.7 MB |

## 4. ملاحظات وعوائق

1. **لا تغيير مطلوب في `platform-core`**: كل ما يحتاجه العميل موجود في `build/full-system`.
   فحصٌ لخلل مُفترض في `ai.enabled` أظهر أن المفتاح غير موجود أصلاً في الـ Backend، فلا يوجد
   ما يُصلح — ولم تُعدَّل أي ملفات Backend.
2. **حدّ throttle على الدخول**: تكرار المحاولات أثناء التطوير يعطي 429؛ يُفرَّغ بـ
   `php artisan cache:clear` محلياً.
3. **`products`**: يعيد 404 حتى يُربط المتجر بتكامل المتجر؛ الواجهة تعرض رسالة صريحة.
4. **MSI**: البناء يحتاج Windows، وقد نجح على GitHub Actions:
   run [46635205545](https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46635205545)
   (الوظائف الثلاث: Frontend، Rust، Windows MSI — كلها success).

## 5. رابط CI

- PR: https://github.com/habitagolk-droid/alalamia-desktop/pull/2
- Run: https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46635205545
- الأثر: `alalamia-desktop-msi` (3.7 MB)
