# تغييرات Desktop المطلوبة — قائمة تنفيذ مرتّبة

المرجع: `docs/backend-audit/CONTRACT_DECISIONS.md` (Q1–Q4) وقائمة الانتظار `BACKEND_BINDING_QUEUE.md`.
الحالة: **خطة، لا تنفيذ**. لم يُعدَّل أي ملف كود في هذه المهمة، و`AUTH_RUNTIME_ENABLED` يبقى `false`.

---

## 0. المبدأ الحاكم

1. لا ملف يُعدَّل قبل أن تفتح بوابته بدليل من Staging.
2. لا عقد يُسجَّل في `VERIFIED_CONTRACTS` أو `AUTH_CONTRACTS` قبل اعتماده واختباره.
3. رمز الوصول في **ذاكرة العملية**؛ رمز التجديد في **Windows Credential Manager**؛ **لا** `localStorage`/`sessionStorage`/ملفات.
4. التخزين والتجديد يُنفَّذان في **طبقة Rust**، لا في webview.

### ملاحظة معمارية تلزم كل بنود G1+

الخادم لا يرسل CORS headers تسمح بالكوكي، وCSP الحالي يمنع أي أصل بعيد (`connect-src 'self' ipc: http://ipc.localhost`).
لذلك:

| نوع الطلب | المسار | لماذا |
| --- | --- | --- |
| `auth.login` / `auth.refresh` / `auth.logout` | **Rust** (أوامر Tauri) | يحتاج قراءة/كتابة رمز التجديد في WCM، ولا يمرّ عبر CORS ولا CSP |
| طلبات البيانات (orders, customers, …) | webview `fetch` + `Authorization: Bearer` | يتطلب إضافة أصل الخادم إلى `connect-src` في `tauri.conf.json` |

هذا يعني أن **CSP يتغيّر في G1**، لا في G0.

---

## 1. G0 — اعتماد المواصفة وبيئة Staging

| الملف | التغيير | الاختبار |
| --- | --- | --- |
| `docs/backend-audit/BACKEND_OPENAPI.yaml` | يُحدَّث فقط عند اعتماد المالك؛ يبقى `audit.1` حتى ذلك الحين | مراجعة بشرية |
| `src/api/config.ts` | لا تغيير كود؛ يُضبط عنوان staging عبر `VITE_ALALAMIA_API_BASE_URL` في بيئة البناء | `apiConfig.spec.ts` (موجود) |
| `.env.example` (جديد، بلا أسرار) | إظهار اسم المتغيّر فقط | `noSecrets.spec.ts` (قائم؛ يجب أن يمر) |
| `src-tauri/tauri.conf.json` | **لا تغيير بعد** (CSP يُحدَّث في G1) | — |

**لا يُسجَّل أي عقد في هذه البوابة.**

---

## 2. G1 — المصادقة (يعتمد على B1 + B4)

| الملف | التغيير | الاختبار |
| --- | --- | --- |
| `src/api/contracts/auth.ts` | تسجيل `auth.login`, `auth.me`, `auth.logout` **بعد** اعتماد الشكل؛ `auth.refresh` يبقى غير مسجّل لأنه يُنفَّذ عبر Rust | تحديث `authService.spec.ts` |
| `src/auth/authService.ts` | `signIn`/`signOut`/`loadSession` عبر قناة Rust؛ لا تخزين ولا تسجيل | `authService.spec.ts` + جديد `authChannel.spec.ts` |
| `src/auth/sessionState.ts` | يحمل `user` + `permissions` + `scopes` من `/auth/me` | `sessionState.spec.ts` |
| `src-tauri/src/auth.rs` (جديد) | أوامر: `auth_login`, `auth_refresh`, `auth_logout`, `session_load`؛ يحتفظ برمز الوصول في الذاكرة | Rust unit tests |
| `src-tauri/src/lib.rs` | تسجيل الأوامر | `cargo test` |
| `src-tauri/Cargo.toml` | إضافة عميل HTTP (`reqwest` مع `rustls`) — **تبعية جديدة تحتاج مراجعة** | — |
| `src-tauri/capabilities/*.json` | السماح للأوامر الجديدة فقط | فحص يدوي + CI |
| `src-tauri/tauri.conf.json` | إضافة أصل الخادم إلى `connect-src` (لا `*`) | `security.spec` (جديد، يقرأ الملف) |
| `src/modules/auth/LoginPage.vue` (جديد) | نموذج دخول حقيقي | `LoginPage.spec.ts` |
| `src/router/index.ts` | تسجيل مسار `login` باسم `AUTH_LOGIN_ROUTE_NAME` | `router.spec.ts` (جديد) |

**لماذا `auth.refresh` ليس عقداً في `AUTH_CONTRACTS`:** لأنه لا يمرّ عبر `ApiClient` ولا عبر webview. يُوثَّق في Rust كعقد داخلي مع نفس الشكل المعتمد من B1.

---

## 3. G1-T — دورة الجلسة + التخزين الآمن (يدمج G7)

| الملف | التغيير | الاختبار |
| --- | --- | --- |
| `src-tauri/src/vault.rs` (جديد) | `keyring` (Windows Credential Manager): `save/load/clear` لرمز التجديد فقط، بمفتاح ثابت `alalamia.desktop/refresh` | Rust: `vault_roundtrip`, `vault_clear_is_idempotent` |
| `src/auth/sessionVault.ts` | استبدال الرفض المقصود (`SecureStorageUnavailableError`) بتنفيذ عبر أوامر Tauri؛ **بلا أي fallback** | `sessionVault.spec.ts` (موجود — يُوسَّع) يثبت غياب `localStorage` |
| `src-tauri/Cargo.toml` | إضافة `keyring` — **تبعية جديدة تحتاج مراجعة** | — |
| `src/auth/runtime.ts` | `AUTH_RUNTIME_ENABLED = true` **فقط** بعد نجاح كل ما يلي | `runtime.spec.ts` (جديد) |
| `tests/unit/sessionLifecycle.spec.ts` (جديد) | 12 حالة: دخول، انتهاء وصول، تجديد، إعادة استخدام رمز، إبطال من الخادم، خروج، فشل القفل | — |

**شروط إلزامية لتفعيل `AUTH_RUNTIME_ENABLED`:**

1. `auth_login_returns_refresh_token_in_body_when_asked` يمر على Staging.
2. `auth_refresh_rejects_reused_body_token_and_revokes_family` يمر على Staging.
3. رمز التجديد لا يظهر في أي log أو استجابة IPC في اختبارات Rust.
4. إغلاق التطبيق وإعادة فتحه يستعيد الجلسة من WCM (اختبار E2E على Windows).
5. `noSecrets.spec.ts` و`sessionVault.spec.ts` يمرّان (لا تخزين ملفّي).

---

## 4. G2 — الصلاحيات (يعتمد على B2)

| الملف | التغيير | الاختبار |
| --- | --- | --- |
| `src/auth/permissions.ts` | تعداد الصلاحيات من قائمة الخادم **حرفياً** (18 مفتاحاً بعد الاعتماد)، بلا wildcard وبلا `*` | `permissions.spec.ts` |
| `src/auth/sessionState.ts` | خزن `scopes[].permissions` لكل متجر | `sessionState.spec.ts` |
| `src/auth/routeAccess.ts` | المقارنة بالصلاحية الحقيقية + نطاق المتجر | `routeAccess.spec.ts` |
| `src/router/index.ts` | `meta.permission` لكل مسار غيّر صلاحيته | `routeMetadata.spec.ts` |
| `src/locales/{ar,en}.ts` | مفاتيح رسالة «لا صلاحية» — **ملف مشترك: يُنسَّق مع Operations** | `i18n.spec.ts` |

**قاعدة:** لا صلاحية تُضاف إلى `permissions.ts` قبل ظهورها في استجابة `/auth/me` المعتمدة.

---

## 5. G3–G5 — الوحدات (بالترتيب بعد G2)

| البوابة | الملفات | الاختبار |
| --- | --- | --- |
| G3 الطلبات | `src/api/contracts.ts` (تسجيل `orders.list`/`orders.detail`), `src/queries/useOrdersResource.ts` (جديد) أو توسيع `useListResource.ts`, `src/modules/orders/*`, أعمدة في `ResourceWorkspace.vue` | `ordersContract.spec.ts`, `ordersStates.spec.ts` |
| G4 المنتجات | `src/queries/useProductsResource.ts`, `src/modules/products/*` | `productsContract.spec.ts` + حالة «سقف 100» صريحة |
| G5 العملاء | `src/queries/useCustomersResource.ts`, `src/modules/customers/*` | `customersContract.spec.ts` + تقنيع (`redaction.spec.ts` قائم) |

**لازم في كل بند:** تمثيل المال كما يصل (سلسلة عشرية) بلا تحويل صامت، أو محوّل مكتوب ومختبر صراحةً (قرار B11).

---

## 6. G6 — الترقيم والبحث

| الملف | التغيير | الاختبار |
| --- | --- | --- |
| `src/queries/useListResource.ts` | معاملات الخادم الفعلية (`per_page`, `page`)، شكلين من `meta` | `useListResource.spec.ts` |
| `src/components/data/PaginationBar.vue` | ربط بالـ`meta` الحقيقي | `PaginationBar.spec.ts` |
| `src/components/data/ResourceWorkspace.vue` | تفعيل `searchEnabled` بعد تأكيد سلوك البحث العربي | `searchBehavior.spec.ts` |

---

## 7. G7 — مُدمج في G1-T

بعد الدمج (قرار Q1)، لا عمل متبقٍ في G7 إلا تحسينات لاحقة: `clear` عند الخروج، تدوير القفل، اختبار الترقية من إصدار سابق.

---

## 8. ملفات مشتركة — تُنسَّق قبل اللمس

| الملف | من يملكه | القاعدة |
| --- | --- | --- |
| `src/locales/ar.ts`, `src/locales/en.ts` | Core + Operations | تُنسَّق كل إضافة مفتاح |
| `src/stores/session.ts` | Core | تغييره في G1 |
| `src/components/data/*` | Core | G6 فقط |

**لم يُلمس أي منها في هذه المهمة.**

---

## 9. ما لا يُنفَّذ في أي بوابة

| ممنوع | السبب |
| --- | --- |
| حفظ رمز في `localStorage`/`sessionStorage`/ملف | Q1 |
| Cookie-based refresh من webview | CORS/CSP |
| صلاحيات مشتقة أو wildcard | Q2 |
| عقود من `BACKEND_OPENAPI.yaml` قبل اعتمادها | Q3 |
| تفعيل واجهة قبل `G1-T` و`G2` | Q4 |
| بيانات أو حسابات تجريبية | قيود المشروع |

## 10. ترتيب التنفيذ المقترح (بأقل مخاطرة)

1. G0 اعتماد → تسجيل عقود المصادقة الثلاثة فقط.
2. G1 أوامر Rust + نموذج دخول (بلا تفعيل حارس).
3. G1-T فتح التخزين الآمن + 12 اختباراً → `AUTH_RUNTIME_ENABLED = true`.
4. G2 صلاحيات → حارس مسارات فعّال.
5. G3 → G5 قراءة → G6 ترقيم/بحث → G7 تحسينات.
