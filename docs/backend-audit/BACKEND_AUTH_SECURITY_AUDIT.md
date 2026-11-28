# تدقيق الأمن والعزل والمصادقة

النطاق: قراءة كود + قراءة اختبارات + فحص شبكي غير مُصادق (GET/OPTIONS). **لا** اختبار اختراق، **لا** كتابة، **لا** بيانات عميل.

---

## 1. نموذج المصادقة الفعلي

| البند | الواقع | التصنيف |
| --- | --- | --- |
| نوع الحزمة | لا Sanctum، لا Passport، لا JWT | VERIFIED |
| رمز الوصول | مبهم `bin2hex(random_bytes(32))` = 64 hex، مخزّن `sha256` فقط | VERIFIED |
| عمر رمز الوصول | 10 دقائق (يُقصّ إلى نهاية الجلسة إن كانت أقرب) | VERIFIED |
| رمز التجديد | مبهم 64 hex، مخزّن `sha256`، عمر 30 يوماً | VERIFIED |
| نقل رمز التجديد | **كوكي HttpOnly** باسم `platform_refresh_token`، `path=/api/v1/auth`، `SameSite=Lax`، `Secure` في الإنتاج | VERIFIED |
| التدوير | كل refresh يستهلك السجل ويُصدر رمزاً جديداً داخل نفس العائلة | VERIFIED (`test_refresh_rotates_both_tokens_and_keeps_the_same_session`) |
| كشف إعادة الاستخدام | استخدام رمز مستهلك يُبطل **العائلة والجلسة** | VERIFIED (`test_reusing_a_rotated_refresh_token_revokes_the_family_and_the_session`) |
| الإبطال | `logout` يبطل الجلسة (ومعها كل رموزها)، ويحذف الكوكي | VERIFIED |
| فصل القنوات | رمز business لا يصلح لـmanagement والعكس (وسطية تتحقق من `session.channel`) | VERIFIED (`test_management_channel_tokens_are_rejected_by_the_business_guard`) |
| إبطال فعلي لرموز الوصول | لا يوجد revoke فردي لرمز وصول؛ الإبطال على مستوى الجلسة | VERIFIED (بالتصميم) |
| كشف الكوكي في الويب | مسار الكوكي مقيّد بـ`/api/v1/auth` | VERIFIED |

---

## 2. الحدود والحدود المعدّلة في الإنتاج

| المسار | الحد | حسب |
| --- | --- | --- |
| `POST /auth/login`, `/auth/management/login` | 6/دقيقة | IP |
| `POST /auth/refresh` | 20/دقيقة | IP |
| كل مسارات business | 240/دقيقة | مستخدم/IP |
| كل مسارات management | 120/دقيقة | مستخدم/IP |
| `/up`, `/healthz`, `/readyz` | بلا حد | عام |

اختبار يثبت أن **كل** مسار business/management محمي بحد: `ApiHardeningTest::test_every_business_and_management_route_is_rate_limited`.

**فجوة:** لا قفل حساب بعد فشل متكرر (rate limit فقط)، ولا `Retry-After` موثّق، ولا سجل محاولات دخول فاشلة (لا يظهر في الكود).

---

## 3. العزل (Tenant / Store Isolation)

| السؤال | الجواب | الدليل |
| --- | --- | --- |
| هل يوجد عزل مستأجر؟ | نعم لكل قراءة/كتابة متجرية: الاستعلامات مقيّدة بـ`store_id`، والتفويض يتحقق من عضوية المستأجر **وعضوية المتجر** | `AuthorizationService::hasActiveMembership` |
| تغيير المعرف لسجل متجر آخر | يُرجع 404 (ليس 403) — السجل غير مرئي أصلاً | `test_an_order_from_another_store_is_not_visible`, `test_a_customer_from_another_store_is_not_visible`, `test_a_conversation_from_another_store_is_not_visible`, `test_products_are_denied_across_tenants`, `test_sync_runs_of_another_store_are_not_visible` |
| نفس المستأجر، متجر آخر | مرفوض | `test_products_are_denied_across_stores_of_the_same_tenant` |
| المتجر غير النشط | 404 `store_not_found` | Controllers |
| الأدوار داخل المتجر | `role_assignments` بـ`scope_type=store` + `scope_key=<store_id>`، مع `revoked_at` و`expires_at` | `AuthorizationService::allows` |
| management | يشترط `scope=platform`, `scope_key='platform'`, قناة management | نفس الملف |
| هل يمكن تخمين ULID؟ | المسارات مقيّدة بـ`whereUlid`؛ والقيمة العشوائية عالية الإنتروبيا | `routes/api.php` |

**نتيجة:** عزل البيانات سليم بنيوياً، ومدعوم باختبارات صريحة. المصادقة والتفويض يحدثان **قبل** أي وصول خارجي (اختبار `authentication_and_permission_are_checked_before_upstream_access`).

---

## 4. 401 مقابل 403

| الحالة | الاستجابة | ملاحظة لعميل Desktop |
| --- | --- | --- |
| بلا توكن / توكن منتهٍ / جلسة ملغاة / توكن قناة أخرى | 401 `{"message":"Unauthenticated."}` | **يجب** إنهاء الجلسة محلياً — لا محاولة إعادة |
| توكن صالح بلا صلاحية | 403 `{"error":{"code":"forbidden"}}` | **يجب** إبقاء الجلسة وإظهار حجب، لا إنهاء جلسة |

هذا التمييز مؤكد حيّاً للـ401، ومن كود كل Controllers للـ403. لا يوجد 403 مضلّل على شكل 404 إلا في حالة السجل غير المرئي (وهذا سلوك أمني مقصود).

---

## 5. التحقق من المدخلات

| البند | الواقع |
| --- | --- |
| مكان التحقق | داخل Controllers عبر `$request->validate()` (لا Form Requests) |
| القوائم المغلقة | `in:` لكل الحالات/الأولويات/القنوات |
| الحدود العددية | `per_page ≤ 100`, `quantity ≤ 100000`, `unit_price ≤ 99999999`, `messages ≤ 50`, `content ≤ 8000` |
| الفرادة | `orders.number` و`customers.phone` و`customer_groups.name` فريدة **لكل متجر** |
| المعرّفات | `whereUlid` على كل معامل مسار |
| الترويسات | `X-Correlation-ID` يُنقّى (≤128، `[A-Za-z0-9._:-]`) أو يُستبدل بـUUID |
| الملفات المرفوعة | لا رفع ملفات في أي مسار حالي |

---

## 6. حماية بيانات العملاء

| البند | الواقع | التقييم |
| --- | --- | --- |
| الحقول المعرِّضة | `name, phone, email, notes` تُعاد كاملة في تفاصيل العميل وقوائمه لمن يملك `customers.read` | مناسب لموظف خدمة، ويحتاج إخفاءً اختيارياً لوظائف أوسع |
| البحث | `LIKE` مباشر على `phone`/`email` — لا تسريب خارجي، لكن يمكن استنتاج الوجود | مقبول داخلياً |
| التصدير CSV | يتضمن صفوف عملاء حقيقية (`test_the_csv_export_writes_real_customer_rows`) | يجب تعطيله في Desktop بالمرحلة الأولى |
| السجلات | `LOG_LEVEL=warning` و`APP_DEBUG=false` | ✅ لا أثر كامل على الأخطاء في الإنتاج |
| `error_log` في جذر التطبيق | موجود ويُكتب إليه | **يُنصح** بنقله/مراجعته — قد يحوي مسارات وأخطاء (لم تُقرأ محتوياته) |

---

## 7. CORS / CSRF / CSP

> **قرار معتمد (Q1):** لن يعتمد Desktop على الكوكي ولا على CORS-credentials. رمز التجديد يُنقل في جسم JSON ويُخزَّن في Windows Credential Manager، والتجديد يُنفَّذ في Rust. هذا يلغي الحاجة إلى `Access-Control-Allow-Credentials: true`. تبقى ملاحظات القسم أدناه قائمة كتوثيق لسلوك الخادم الحالي.

| البند | الواقع (مثبت شبكياً) | الأثر على Desktop |
| --- | --- | --- |
| `Access-Control-Allow-Origin` | `*` (بلا `Vary: Origin` للمصدر الفعلي) | يسمح بطلبات Bearer من أي أصل |
| `Access-Control-Allow-Credentials` | **غائب** | **الكوكي لا يُرسل/يُقبل من webview** → refresh مستحيل |
| `Access-Control-Allow-Headers` | `authorization` (وترويسات الطلب المطلوبة) | كافٍ للـBearer |
| SameSite الكوكي | `Lax` | لن يُرسل في طلب cross-site حتى لو سُمح بـcredentials |
| CSRF | لا حماية CSRF على `/api/*` (يستخدم Bearer) | مقبول — لكن `refresh` يعتمد على كوكي فقط؛ `SameSite=Lax` يمنع POST cross-site، لذا الخطر منخفض |
| CSP | ترويسة `content-security-policy: upgrade-insecure-requests` فقط (من Hostinger) | لا يحمي التطبيق المكتبي |
| HSTS | غير ظاهر في الاستجابة | يحتاج تأكيداً |

**الخلاصة الأمنية/التكاملية:** رموز الوصول آمنة النقل عبر Bearer؛ **نقطة الضعف الوحيدة الحقيقية للتطبيق المكتبي هي آلية refresh** المعتمدة على كوكي لا يمكن إرساله من webview.

**حلّان ممكنان (أحدهما يجب اختياره — كلاهما تغيير خارج نطاق التدقيق):**
1. **عميل أصلي:** استخدام HTTP من طبقة Rust في Tauri (`tauri-plugin-http`) بحيث تُدار الكوكي خارج المتصفح (لا CORS ولا SameSite). لا يحتاج تغييراً في الخادم، لكن يحتاج مراجعة أمنية لتخزين الكوكي.
2. **تغيير Backend:** إعادة رمز التجديد في جسم الاستجابة (أو endpoint يقبل `refresh_token` في الجسم) + CORS بمصدر محدّد مع `allow-credentials`. يحتاج قرار مالكBackend.

---

## 8. Idempotency وأثر الإرسال

| العملية | التكرار | الدليل |
| --- | --- | --- |
| `campaigns.transition(launch)` | لا يُنشئ إشعاراً ثانياً لنفس المستلم | `test_delivering_the_same_campaign_twice_creates_no_second_notification` |
| `notifications.dispatch` | idempotent على القناة الداخلية | `test_dispatching_delivers_on_the_internal_channel_and_is_idempotent` |
| `orders.store` | يرفض تكرار `number` لكل متجر | `test_a_duplicate_order_number_in_the_same_store_is_rejected` |
| `integrations.sync` | ينشئ run لكل استدعاء (لا idempotency key) | `IntegrationSyncTest` |
| ترويسة `Idempotency-Key` | **غير مدعومة** | MISSING |

**قاعدة للـDesktop:** لا تُبنى أي عملية كتابة على افتراض idempotency عبر ترويسة؛ الاعتماد على الخادم فقط حيث أثبتته الاختبارات.

---

## 9. الحدود التشغيلية

| البند | الواقع | التصنيف |
| --- | --- | --- |
| `QUEUE_CONNECTION=sync` | كل مهمة تُنفَّذ داخل الطلب → زمن استجابة أعلى وأثر مباشر | VERIFIED |
| لا cron | `outbox:work` و`campaigns:dispatch-due` و`notifications:dispatch-due` غير مجدولة | BLOCKED — قرار تشغيلي |
| بيئة Staging | غير موجودة | BLOCKED |
| نسخ احتياطي/مراقبة | غير مرئي من الحساب | BLOCKED |

---

## 10. الاختبارات المطلوبة في Staging قبل أي ربط كتابة

1. **دورة الجلسة الكاملة من عميل أصلي:** login → استخدام Bearer → refresh → إبطال عبر logout → رفض الرمز القديم.
2. **إعادة استخدام رمز تجديد** → إبطال العائلة + 401 فوري للرمز الحالي.
3. **انتهاء رمز الوصول** (10 دقائق) → 401 مرة واحدة → refresh ناجح → استمرار العمل.
4. **CORS من أصل التطبيق الفعلي** (`tauri://localhost` وسواه) مع/بدون credentials.
5. **العزل:** محاولة قراءة سجل متجر آخر بمعرّف صحيح ⇒ 404 متوقّع، ومحاولة صلاحية ناقصة ⇒ 403.
6. **الحدود:** 6 محاولات دخول/دقيقة ⇒ 429؛ 240 طلب/دقيقة ⇒ 429؛ سلوك `Retry-After`.
7. **شكل 422** مقابل `{error:{code}}` — تثبيت تعامل العميل.
8. **المنتجات:** فشل البوابة (timeout/401/5xx/JSON تالف) ⇒ 502/503 بالحقول `retryable` و`correlation_id`، وسقف 100.
9. **التقارير:** CSV يفتح بترميز UTF-8 سليم، ونطاق `from/to` شامل/حاسم.
10. **الحملات/الإشعارات:** التكرار لا ينتج إرسالاً ثانياً (Staging بمزوّد وهمي فقط).
11. **الحذف/الإبطال:** مستخدم مسحوب العضوية يفقد الوصول فوراً (بدون انتظار انتهاء الرمز).
12. **نقل الكوكي في العميل الأصلي:** إن اختير الحل 1، إثبات أن الكوكي لا يُسجَّل في قرص غير مشفّر.

> كل ما سبق **لا يُنفَّذ على الإنتاج**؛ يحتاج Staging + موافقة المالك.
