# TASK 15 — إثبات أن تطبيق Desktop يعمل فعلياً على Backend حقيقي

**التاريخ:** 2026-12-01
**الفرع:** `integration/backend-wiring` (PR #2)
**النطاق:** تشغيل حزمة الإصدار (release) على `platform-core` حقيقي، وتغطية كل خدمة تسمح بها
صلاحيات الحساب، مع أدلة مرئية وسجل تشغيل خام. لا تغيير في أي Backend أو متجر.

---

## 1. الخلاصة

- **27 / 27 فحصاً ناجحاً** عبر WebDriver على حزمة إصدار مبنية بـ `tauri build` (أصول مضمّنة،
  بلا خادم تطوير) مقابل Backend `platform-core` حقيقي على `http://127.0.0.1:8081/api`.
- الحساب المستخدم `verifyagent@platform.test` يملك 9 صلاحيات، فظهرت له 10 وحدات في الشريط
  الجانبي، وكل وحدة منها جلبت بياناتها من الخادم أو أعلنت حالتها الموثّقة.
- أُصلح عيب حقيقي ظهر أثناء الإثبات: شارة الاتصال كانت تبقى «مهيّأ — لم يُتحقق» والنسخة
  العربية من نص الإعدادات كانت تقول «لا يوجد اتصال فعلي في هذه المرحلة» بينما التطبيق يرسل
  طلبات فعلية ويعرض بياناتها.

## 2. بيئة التشغيل

| العنصر | القيمة |
| --- | --- |
| نظام التشغيل | Linux (حاوية) — `Xvfb :99` 1440×900 |
| الحزمة | `src-tauri/target/release/alalamia-desktop` مبنية بـ `npx tauri build --no-bundle` |
| مشغّل الأتمتة | `tauri-driver` 2.x + `WebKitWebDriver` (W3C WebDriver) |
| الـ Backend | `platform-core` (Laravel) على `127.0.0.1:8081`، API v1 |
| البيانات | بيانات التحقق الموجودة في الـ Backend أصلاً؛ لم يُضف أي حساب أو صف جديد من التطبيق |

## 3. النتائج — 27/27

| # | الفحص | النتيجة |
| --- | --- | --- |
| 1 | تثبيت نظيف يفتح معالج التهيئة | PASS |
| 2 | الانتقال إلى خطوة الاتصال | PASS |
| 3 | فحص حقيقي للخادم (`GET /v1/auth/me` → 401 متوقّع قبل الدخول، API v1، 58ms) | PASS |
| 4 | حساب الجاهزية (`api/auth/secureStore/settings/network`) | PASS |
| 5 | حفظ العنوان بعد فحص ناجح فقط | PASS |
| 6 | التسليم إلى شاشة الدخول | PASS |
| 7 | تسجيل دخول حقيقي | PASS |
| 8 | مُحدِّد المتجر يظهر لمتجرين | PASS |
| 9 | الشريط الجانبي = الوحدات المسموحة بالصلاحيات | PASS |
| 10 | مؤشرات لوحة التحكم من الخادم (2 عميل، 1 محادثة، 7 رسائل، 1 طلب) | PASS |
| 11 | قائمة المحادثات | PASS |
| 12 | العملاء من الخادم | PASS |
| 13 | تفاصيل عميل + موافقاته | PASS |
| 14 | الطلبات من الخادم | PASS |
| 15 | تفاصيل طلب + بنود | PASS |
| 16 | المنتجات: حالة «غير مرتبط» موثّقة بدل بيانات وهمية | PASS |
| 17 | المتاجر: المتجر النشط + العدد | PASS |
| 18 | الموظفون | PASS |
| 19 | التسويق: يعلن حدود العقد (الإرسال معطّل) | PASS |
| 20 | التقارير: ملخّص الخادم | PASS |
| 21 | الإعدادات: العنوان المحفوظ وحقائق الجلسة | PASS |
| 22 | تفاصيل محادثة + رسائلها | PASS |
| 23 | إرسال رد يُحفظ ويُعرض | PASS |
| 24 | إعادة التشغيل تحفظ العنوان | PASS |
| 25 | استعادة الجلسة على هذه المنصة (موثّقة: لا مخزن اعتماد في Linux) | PASS |
| 26 | الشريط الجانبي يُبرز الوحدة الحالية وحدها (`nav-item-settings`) | PASS |
| 27 | تسجيل الخروج يعيد إلى شاشة الدخول | PASS |

السجل الخام: [`docs/verification/verify-run.txt`](docs/verification/verify-run.txt).

## 4. الأدلة المرئية

| الملف | ما يثبته |
| --- | --- |
| `docs/verification/store-picker.png` | جلستان/متجران من ردّ الخادم |
| `docs/verification/dashboard-live-backend.png` | مؤشرات محسوبة على الخادم + شارة «متصل — تحقق ناجح» |
| `docs/verification/conversation-reply.png` | محادثة حقيقية مع ردود أرسلها التطبيق |
| `docs/verification/products-blocked-state.png` | `store_integration_unavailable` تُعرض كحالة موثّقة |
| `docs/verification/settings-connection.png` | العنوان المحفوظ وحقائق الجلسة |

## 5. العيب الذي أُصلح

| قبل | بعد |
| --- | --- |
| `connection.configured` ثابتة «مهيّأ — لم يُتحقق» حتى مع جلسة تعمل | `ConnectionState` يحمل `'verified'`، ويُضبط عند وجود جلسة مصادَق عليها |
| نص الإعدادات: «لا يوجد اتصال فعلي في هذه المرحلة» | «كل الطلبات تمر عبر عميل مركزي واحد، ويُرسل كل طلب إلى عنوان Backend المحفوظ» |

الملفات: `src/composables/useConnectionState.ts`، `src/locales/ar.ts`، `src/locales/en.ts`،
`tests/helpers/renderApp.ts`، `tests/component/shell.spec.ts`.

## 6. الاختبارات الآلية

| الأمر | النتيجة |
| --- | --- |
| `npm run typecheck` (`vue-tsc` + `tsc` للعقد) | نجح |
| `npx vitest run` | 315 اختباراً في 55 ملفاً — كلها ناجحة |
| `npm run build` | نجح |
| `npx tauri build --no-bundle` | نجح (حزمة إصدار بأصول مضمّنة) |

## 7. Windows MSI

حزمة Windows لا تُبنى على Linux. الوظيفة `windows-msi` في `CI` تبني `npx tauri build --bundles msi`
على `windows-latest` وترفع `alalamia-desktop-msi` كأثر. رابط التشغيل لهذا الرأس:

- التشغيل النهائي: https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46671614253 (الرأس `71d45f7`)
- النتيجة: `Frontend (typecheck + build)` نجح، `Rust (fmt + clippy + test)` نجح، `Windows MSI build` نجح
- الأثر: `alalamia-desktop-msi` (~3.8 MiB) من التشغيل نفسه

## 8. القيود المعروفة

- استعادة الجلسة تعتمد على مخزن اعتماد النظام؛ في Linux لا يوجد، فالتطبيق يعلن ذلك بدل ادّعاء
  الاستعادة. على Windows يُستخدم Credential Manager.
- `store_integration_unavailable` حالة خادم حقيقية لهذا المتجر، لا خطأ في التطبيق.
- الفحص يشغّل حزمة الإصدار على Linux/WebKitGTK؛ تنفيذ Windows نفسه يحتاج تشغيل السكربت على
  جهاز Windows، وهو ما تغطيه حزمة MSI فقط.
- في إحدى اللقطات ظهر إبراز «التقارير» أثناء الانتقال إلى «الإعدادات»؛ فحص الـ DOM في نفس
  التشغيل أثبت أن الوحدة المُبرزة هي `nav-item-settings` وحدها، والسبب تأخّر إعادة الرسم في
  WebKitGTK وليس حالة خاطئة في التطبيق.
