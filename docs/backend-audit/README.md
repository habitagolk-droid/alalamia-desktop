# تدقيق Backend — فهرس التسليم

نُفِّذ في 2026-11-28 بصلاحية قراءة فقط على النظام المنشور، دون أي تعديل إنتاجي.

| المستند | المحتوى |
| --- | --- |
| [`BACKEND_API_AUDIT.md`](./BACKEND_API_AUDIT.md) | الحكم العام، البيئة، مصدر الكود، جاهزية الوحدات، أجوبة الأسئلة السبعة |
| [`BACKEND_ENDPOINT_MATRIX.md`](./BACKEND_ENDPOINT_MATRIX.md) | كل مسار: طريقة، صلاحية، معاملات، جسم، استجابة، أخطاء، ترقيم، حد، قراءة/كتابة |
| [`BACKEND_AUTH_SECURITY_AUDIT.md`](./BACKEND_AUTH_SECURITY_AUDIT.md) | الجلسة والرموز والتدوير، العزل، 401/403، CORS/CSP، الخصوصية، Idempotency، اختبارات Staging |
| [`BACKEND_DESKTOP_BINDING_PLAN.md`](./BACKEND_DESKTOP_BINDING_PLAN.md) | خطة ربط من 6 مراحل، مصفوفة مخاطر، ما يطلبه Desktop تنفيذياً |
| [`BACKEND_OPENAPI_GAPS.md`](./BACKEND_OPENAPI_GAPS.md) | النواقص مقابل مواصفة OpenAPI، مرتّبة P0/P1/P2 |
| [`BACKEND_OPENAPI.yaml`](./BACKEND_OPENAPI.yaml) | مواصفة OpenAPI 3.1 **مستخرجة** من التنفيذ: 66 مساراً / 79 عملية، كل المراجع محلولة، ومتحققة بـ`openapi-spec-validator` |
| [`BACKEND_GAP_REPORT.md`](./BACKEND_GAP_REPORT.md) | مطابقة المتطلبات بالبوابات + التصنيف بالأدلة + قرار التنفيذ (9 أسئلة) |
| [`CONTRACT_DECISIONS.md`](./CONTRACT_DECISIONS.md) | القرارات المعتمدة Q1–Q4 (refresh، صلاحيات، OpenAPI، ترتيب البوابات) وأثرها |

## منهج التدقيق وحدوده

- قراءة الكود المنشور فعلياً (تم تنزيل الشجرة إلى بيئة محلية للتحليل، بلا `vendor` وبلا `.env`).
- قراءة الاختبارات القائمة لاعتبار العقد `VERIFIED` (كود + اختبار).
- فحوصات شبكية غير مُصادقة: `GET /up`, `GET /api/v1/business/stores`, `GET /api/v1/auth/me`, و`OPTIONS` Preflight — بلا أي كتابة.
- **لم** يُقرأ `.env` (قيم)، **لم** تُقرأ قاعدة البيانات، **لم** تُشغَّل اختبارات على الإنتاج، **لم** يُنفَّذ أي Artisan أو Migration أو Seeder.

## أهم ثلاث نتائج

1. **الجلسة لا تعمل من تطبيق مكتبي اليوم:** رمز التجديد في كوكي `HttpOnly` + CORS `*` بلا `allow-credentials` + `SameSite=Lax` ⇒ refresh مستحيل من webview. رمز الوصول (10 دقائق) كافٍ للقراءة فقط.
2. **لا مسار يعيد صلاحيات المستخدم التجاري:** `/auth/me` يعيد الهوية فقط؛ تعداد الصلاحيات (18 مفتاحاً) موجود فقط في `management`.
3. **المنتجات ليست كتالوجاً:** تُقرأ حيّاً من بوابة `alalamia.shop` بسقف 100 عنصر، ولا تفاصيل ولا مخزون.

## أثر ذلك على مستودع Desktop

لا شيء بعد. البوابات في `BACKEND_BINDING_QUEUE.md` ما زالت مغلقة:
`G0` (مواصفة + Staging) و`G1-T` (دورة جلسة) و`G2` (تعداد صلاحيات) لم تُفتح. التدقيق **يقلّص المسافة** لكنه لا يفتحها.
