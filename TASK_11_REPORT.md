# تقرير المهمة 11 — الأمان والتكاملات

المستودع: `habitagolk-droid/alalamia-desktop`
الفرع: `main`
التاريخ: 2026-11-28
حالة المهمة: **جزئية — أساس أمان fail-closed وتحصين HTTPS/تعتيم ومراجعة؛ لا جلسة فعلية ولا تخزين نظام بعد**

---

## 1. ما تم تنفيذه فعلياً

1. **إعادة محاولة آمنة** في `src/operations/retry.ts`:
   - تعيد المحاولة فقط للطلبات `GET` (قراءة).
   - تعيد فقط عند `network`/`timeout` أو HTTP `429`/`5xx`.
   - لا تعيد أبداً `POST/PUT/PATCH/DELETE` ولا `contract`/`not-configured`/`parse`/`aborted` ولا `4xx` (عدا 429).
   - Backoff أسّي مع jitter محدود وسقف، واحترام `AbortSignal` قبل المحاولة وأثناء الانتظار.
2. **مراجعة القيود الحالية** وتوثيقها:
   - التعتيم موجود في `src/lib/redaction.ts`، وكل بيانات `meta` تمر عبر `redact` قبل وصولها إلى `logger` (نص الرسالة نفسه لا يُعدّل).
   - لم تظهر أسرار في الملفات المضافة، و`.env`/`.env.*` مستثنى في `.gitignore`، و`.env.example` بلا قيم.
   - CSP يقيّد `connect-src` على `'self' ipc:` (يمنع أي اتصال خارجي حتى الموافقة).
   - صلاحيات Tauri `core:default` فقط.
3. **طلبات التنسيق** في `OPERATIONS_HANDOFF.md`: دمج retry في العميل (R8)، عقد الجلسة (R9)، CSP (R5)، الصلاحيات (R6)، CI للتكامل (R7).
4. **تحصين النقل** في `src/api/config.ts`:
   - HTTPS إلزامي، و`http` مسموح فقط لـ `localhost`/`127.0.0.1`/`[::1]`.
   - رفض عنوان Base URL يحتوي بيانات اعتماد.
   - اختبارات في `tests/unit/apiConfig.spec.ts`.
5. **تحصين التعتيم** في `src/lib/redaction.ts`:
   - إزالة query وhash وcredentials من أي قيمة نصية تشبه URL.
   - إخفاء `Bearer <token>` و`password|token|secret|api_key=...` داخل النصوص.
   - حماية إضافية عند تسجيل رابط يحمل `#access_token`.
6. **حارس أسرار آلي** في `tests/unit/noSecrets.spec.ts`: يفحص شجرة `src` بحثاً عن مفاتيح خاصة/Tokens، ويمنع حفظ token/password/session في تخزين المتصفح، ويتحقق من استثناء `.env`.
7. **مراجعة أمنية أولية** في `SECURITY_REVIEW.md`: 16 نتيجة موثقة، منها ثغرتان أُصلحتا (HTTPS/credentials، تعتيم النصوص)، وبنود مفتوحة محجوبة بالعقود.
8. **مزامنة مع Core**: بعد دفع دفعة الأمان، أضاف Core هيكل مصادقة fail-closed (`cbf44fe`) على أساسها. أُعيد تشغيل الحزمة كاملة على `bfad8d4` قبل توثيق النتيجة.

## 2. الملفات المتغيرة

| الملف | التغيير |
| --- | --- |
| `src/operations/retry.ts` | جديد — سياسة إعادة المحاولة |
| `tests/unit/operationsRetry.spec.ts` | جديد — 8 اختبارات |
| `src/api/config.ts` | تعديل — HTTPS إلزامي ورفض credentials (S3) |
| `src/lib/redaction.ts` | تعديل — تعتيم الأسرار داخل النصوص وquery/hash (S4) |
| `tests/unit/apiConfig.spec.ts` | تعديل — اختبار رفض http/credentials وقبول localhost |
| `tests/unit/redaction.spec.ts` | تعديل — اختبار تعتيم النصوص وhash |
| `tests/unit/noSecrets.spec.ts` | جديد — 4 اختبارات حارس أسرار |
| `SECURITY_REVIEW.md` | جديد — مراجعة أمنية أولية |
| `OPERATIONS_HANDOFF.md` | جديد — طلبات R5/R6/R7/R8/R9 |
| `AGENTS.md` | تحديث — قواعد الأمان والحالة |

لم يُعدَّل `src/api/client.ts` ولا `src/api/contracts*` ولا `src-tauri/*` ولا أي ملف من `src/auth/*` الذي يملكه Core.

## 3. APIs المستخدمة ومصدر توثيقها

- **لا يوجد أي استدعاء API.**
- `AUTH_CONTRACTS` و`VERIFIED_CONTRACTS` فارغان؛ هيكل المصادقة من Core غير مفعّل (`AUTH_RUNTIME_ENABLED=false`).
- لا حقن `Authorization` في `ApiClient` بعد (S16/R8).
- `withRetry` لم يُدمج في `ApiClient` لأن الملف مشترك (R8).
- لا يوجد تخزين رموز أو أسرار؛ `SessionVault` يرفض الحفظ، ولا `localStorage` ولا ملفات.

## 4. الاختبارات ونتائجها

| الأمر | النتيجة |
| --- | --- |
| `npm run typecheck` | ✅ على `bfad8d4` |
| `npm run test` | ✅ **36 ملفاً / 212 اختباراً** (155 لمسار التشغيل + 57 من Core) |
| `operationsRetry` | ✅ 8/8 — تصنيف، تأخير، نجاح بعد فشلين، سقف المحاولات، منع الكتابات، منع أخطاء العقد، إلغاء قبل/أثناء الانتظار |
| حراس الأمان | ✅ `noSecrets` 4/4، `redaction` 7/7، `apiConfig` 5/5 |
| اختبارات الشبكة | ✅ `noNetwork.spec.ts` يثبت عدم أي `fetch` حقيقي |
| `npx vite build` | ✅ محلياً وعلى CI (`bfad8d4`) |
| `npm audit --omit=dev` | ✅ 0 ثغرات إنتاج (لقطة) |

## 5. ما لم يُنفذ (مقصود)

- جلسة فعلية/refresh/401/403: هيكل Core موجود لكن `AUTH_RUNTIME_ENABLED=false` و`AUTH_CONTRACTS` فارغ.
- تخزين آمن للرمز (Keychain/Credential Manager) — يحتاج تنفيذ OS + عقد Core وplugin/صلاحية.
- إرفاق `Authorization` في العميل.
- دمج retry في `ApiClient`.
- تعديل CSP أو الصلاحيات.
- أحداث تدقيق حقيقية (`audit.events` غير متاح).
- تكاملات المتجر/الرسائل.
- نقل `createMemoryVault` خارج وحدة الإنتاج (S15، يخص Core).

## 6. العوائق والاعتماديات

| العائق | الأثر |
| --- | --- |
| لا عقد مصادقة وruntime معطّل | لا جلسة حقيقية ولا حماية عملية |
| `src/api/client.ts` مشترك | retry و`Authorization` ينتظران التنسيق (R8) |
| لا عقد تدقيق | لا سجل أحداث من Backend |
| CSP/الصلاحيات مشتركة | أي تغيير يحتاج موافقة (R5/R6) |
| لا تنفيذ keychain | لا مكان آمن للرمز (S2) |
| `createMemoryVault` مُصدَّر للإنتاج | خطر ربط خاطئ مستقبلاً (S15) |
| دفع Core متزامن أثناء CI | أُلغي تشغيل دفعة الأمان ثم أُعيد التحقق على `bfad8d4` |

## 7. Git و CI

- Commit أساس المهمة: `8b646485af0dd6319c59989d296cbd65a3ca0719` (دُفع، CI `46193767960` ✅).
- Commit تحصين الأمان: `54c686cf10ead4a67d21c0d458459e21e20ce034` (دُفع، وأصبح سلفاً لهيكل مصادقة Core).
- Commit تقارير المهام: `cb5d3fef713abed5595e458f34c9dfeead339db0` (CI `46194197649` ✅).
- HEAD عند التوثيق: `bfad8d4ca72ef9b63ad916b5a16f23c5d1bc64a4` (يتضمن `cbf44fe` auth + تقرير Task 2)، وتطابق محلي/بعيد قبل دفعة التوثيق هذه.
- CI على `bfad8d4`: التشغيل `46194902294` — ✅ Frontend + Rust + Windows MSI (يشمل دفعة الأمان + auth).
- تشغيل دفعة الأمان `46194760407` أُلغي بواسطة دفع Core المتزامن، لا بفشل اختبار.

## 8. الخطوة التالية

بعد R9 (عقد الجلسة) وR8 (hook في العميل): تنفيذ مخزن نظام آمن للرمز، إرفاق `Authorization`، دمج retry، تضييق CSP لنطاق HTTPS واحد، إضافة تدقيق من Backend، إزالة `createMemoryVault` من مسار الإنتاج، ثم مراجعة أمنية نهائية وتوقيع قبل TASK 12.

## 9. تحديث — دفعة الوصول والترجمة (2026-11-28)

- أُضيفت 26 اختباراً (وحدة + مكوّن) لفلتر التقارير، وسياسة الأجهزة، وملخص الجاهزية، والتغطية الإنجليزية/LTR.
- الحزمة الكاملة بعد دمج Core: **36 ملفاً / 212 اختباراً**، و`typecheck` وبناء الإنتاج ناجحان.
- لم تتغير أي ضوابط أمنية أو عقود أو ملفات مصادقة؛ حراس `noSecrets`/`redaction`/`apiConfig` ما زالت ناجحة.
- Commit الدفعة: `2c1d300e2758b70c89bf97c9209f80a8ae26059c` — ✅ CI `46198370565` على `180d9f4` (Frontend + Rust + Windows MSI).

## 10. Phase 2 — مراجعة أمنية للدفعة (2026-11-28)

**ما تم فعلياً:**

- لا تغيير في المصادقة أو العقد أو CSP أو الصلاحيات؛ `AUTH_CONTRACTS` ما زال فارغاً و`AUTH_RUNTIME_ENABLED=false`.
- حُصّن قرار إرسال الحملات ضد جدولة غير صالحة وعدد جمهور غير صحيح؛ ما زال المنع الافتراضي قائماً.
- روجعت رسائل الواجهة للتأكد أنها لا تدّعي جاهزية: «العقود مسجلة» ≠ «الوحدة مفعّلة».
- أُضيف اختبار يمنع أي نص عربي داخل القاموس الإنجليزي (بعد اكتشاف تلوث عرضي أثناء الدفعة وأُصلح فوراً).
- حراس `noSecrets` و`redaction` و`apiConfig` و`noNetwork` بقيت ناجحة.

**الملفات:** `src/operations/campaignSafety.ts`، `src/operations/i18n.ts`، `tests/unit/operationsI18n.spec.ts`، `tests/unit/operationsCampaignSafety.spec.ts`.

**الاختبارات:** الحزمة 37 ملفاً / 227 اختباراً، منها حراس الأمان الأربعة. لا اتصال شبكي.

**ما لم يُنفذ:** الجلسة الحقيقية، `Authorization`، retry داخل العميل، CSP، التدقيق، تخزين الرمز الآمن، وتكاملات المتجر/الرسائل.

**Commit التشغيل:** `b41db2e0ceec0ab9390d28bfa9fb598df93b7c02` — مدمج في `34b30fdef234e69f4a7d3516d8cdf3871a475427` — CI `46200531586` ✅ (Frontend + Rust + Windows MSI؛ النتيجة الكاملة في `TASK_12_REPORT.md`).
