# تقرير المهمة 0 — تأسيس مشروع العالمية Desktop

المستودع: `habitagolk-droid/alalamia-desktop`
الفرع: `main`
التاريخ: 2026-11-28

---

## 1. حالة المستودع قبل العمل

- المستودع كان فارغاً تماماً: لا commits، لا ملفات، لا فروع محلية.
- لم تكن هناك أي ملفات Backend أو ملفات متجر Alalamia داخل المستودع، لذلك لم يُعدَّل أي منها.
- تم تنفيذ العمل على فرع `main` كما هو مطلوب.

---

## 2. الملفات المنشأة

```
.github/workflows/ci.yml            CI على Ubuntu + Windows
.gitignore                          تجاهل node_modules / dist / target / أسرار البيئة
README.md                           دليل التشغيل والبناء
TASK_0_REPORT.md                    هذا التقرير
index.html                          نقطة دخول Vite (lang="ar" dir="rtl")
package.json                        الحزم والسكربتات
package-lock.json                   قفل الاعتماديات (مطلوب لـ npm ci)
postcss.config.js                   PostCSS + Tailwind
tailwind.config.ts                  إعداد Tailwind (محتوى + ألوان الهوية)
tsconfig.json                        TypeScript strict لتطبيق Vue
tsconfig.node.json                   TypeScript لأدوات البناء
vite.config.ts                       Vite 5 + حماية منفذ التطوير
src/main.ts                          تهيئة Vue + Pinia + Vue Query + PrimeVue (RTL)
src/App.vue                          لوحة تحكم أولية (هوية التطبيق + حزمة التقنيات)
src/style.css                        طبقة Tailwind + أنماط RTL
src/env.d.ts                         تعريفات الأنواع لـ .vue
src/types/app.ts                     نوع AppMetadata
src/stores/app.ts                    متجر Pinia
src/lib/tauri.ts                     كشف بيئة Tauri
src/queries/appMetadata.ts           استعلام TanStack Query لأمر Tauri
src-tauri/Cargo.toml                 اعتماديات Rust (tauri 2)
src-tauri/Cargo.lock                 قفل اعتماديات Rust
src-tauri/build.rs                   tauri-build
src-tauri/src/main.rs                نقطة دخول Windows
src-tauri/src/lib.rs                 builder + invoke_handler
src-tauri/src/app.rs                 أمر app_metadata + اختبارات وحدة
src-tauri/tauri.conf.json            هوية التطبيق، النافذة RTL، إعداد MSI
src-tauri/capabilities/default.json  صلاحيات النافذة الرئيسية
src-tauri/wix/ar-SA.wxl              ترجمة WiX عربية بترميز UTF-8
src-tauri/wix/en-US.wxl              ترجمة WiX إنجليزية بترميز UTF-8
src-tauri/icons/*                    أيقونات التطبيق (PNG/ICO/ICNS)
```

---

## 3. إصدارات التقنيات

| التقنية | الإصدار |
| --- | --- |
| Tauri (Rust crate) | 2.13.0 |
| tauri-build | 2.8.0 |
| wry | 0.58.2 |
| @tauri-apps/api / cli | 2.13.0 |
| Vue | 3.5.46 |
| Vite | 5.4.21 |
| TypeScript | 5.9.3 (strict) |
| vue-tsc | 2.2.12 |
| PrimeVue | 4.5.5 |
| @primevue/themes | 4.5.4 |
| primeicons | 8.0.2 |
| Tailwind CSS | 3.4.19 |
| PostCSS / Autoprefixer | 8.5.34 / 10.7.1 |
| Pinia | 3.0.4 |
| TanStack Vue Query | 5.108.4 |
| @vitejs/plugin-vue | 5.2.4 |
| Node.js / npm | 24.22.2 / 12.2.2 |
| Rust / Cargo | 1.100.1 / 1.100.1 |

الهوية:

- الاسم: `خدمة العملاء العالمية`
- المعرّف: `shop.alalamia.desktop`
- النافذة: `dir=rtl`، اتجاه عربي، مقاس 1280×800، حد أدنى 1024×720، وعرض وسيط 1366×860.
- اسم الملف التنفيذي: `alalamia-desktop.exe` (ASCII) لتجنب مشاكل المسارات، والاسم العربي يظهر في العنوان وفي اسم حزمة MSI.

---

## 4. نتائج الاختبارات

### محلياً (Linux, هذا الجهاز)

| الاختبار | الأمر | النتيجة |
| --- | --- | --- |
| تثبيت نظيف | `npm ci` | ✅ نجح — 153 حزمة |
| فحص الأنواع | `npm run typecheck` | ✅ نجح — بدون أخطاء |
| بناء الواجهة | `npm run build` | ✅ نجح — vite 5.4.21، 303 وحدة، مجلد `dist/` |
| فحص Rust | `cargo check --all-targets` | ✅ نجح |
| اختبارات Rust | `cargo test` | ✅ نجح — 3 اختبارات مرّت، 0 فشل |
| Clippy | `cargo clippy --all-targets -- -D warnings` | ✅ نجح |
| التنسيق | `cargo fmt --check` | ✅ نجح |

### التحقق البصري

تم تشغيل نسخة الإنتاج المبنية وتصويرها في المتصفح: الواجهة تظهر باتجاه RTL، والعنوان العربي والنافذة والبطاقات تعمل بدون أخطاء وقت التشغيل. القيم الخارجية من أوامر Tauri تظهر `—` في المتصفح لأن استعلام TanStack Query معطّل خارج بيئة Tauri (مقصود، مع Loading Skeletons في بيئة Tauri فقط).

### GitHub Actions

أحدث تشغيل ناجح بالكامل:
<https://github.com/habitagolk-droid/alalamia-desktop/actions/runs/46189604199>

| Job | النتيجة |
| --- | --- |
| Frontend (typecheck + build) — Ubuntu | ✅ success |
| Rust (fmt + clippy + test) — Ubuntu | ✅ success |
| Windows MSI build — Windows Server | ✅ success |

الأثر (Artifact) المنتَج: `alalamia-desktop-msi` بحجم 3,607,138 بايت، ويحتوي ملفَي MSI:

- `خدمة العملاء العالمية_0.1.0_x64_ar-SA.msi` (2,002,944 بايت)
- `خدمة العملاء العالمية_0.1.0_x64_en-US.msi` (1,998,848 بايت)

تم التحقق من أن الملفين بصيغة MSI صحيحة (compound file signature).

محاولات سابقة فشلت وأُصلحت (للتوثيق):

1. التشغيل 46188261859 — فشل MSI بالخطأ `LGHT0311`: ترميز WiX الافتراضي 1252 لا يقبل الاسم العربي. الحل: ملفات `.wxl` بـ `Codepage="utf-8"`.
2. التشغيل 46188991660 — فشل MSI بالخطأ `LGHT0349`: ترميز 65001 غير مسموح لمعلومات الملخص. الحل: ترك `TauriCodepage` لقيمة Tauri (1256 للعربية).

---

## 5. إعداد إنتاج MSI

- `bundle.targets = ["msi"]`
- `bundle.windows.wix.language` = `ar-SA` و `en-US` عبر ملفات ترجمة محلية.
- `webviewInstallMode = downloadBootstrapper` مع تثبيت صامت لـ WebView2.
- `UpgradeCode` ثابت مُولَّد، حتى تُعامَل التحديثات كتحديث لنفس التطبيق لا كتطبيق جديد.
- `mainBinaryName = alalamia-desktop` لتجنّب مشاكل المسارات غير ASCII.
- الأيقونات مضمّنة في `bundle.icon`.

---

## 6. المشكلات والعوائق

1. **تعارض ماكرو Tauri عند تعريف أمر في جذر المكتبة**: `error[E0255] __cmd__app_metadata is defined multiple times`. الحل: نقل الأمر إلى وحدة `src-tauri/src/app.rs` واستخدام `app::app_metadata` في `generate_handler!`.
2. **الاسم العربي وحزمة MSI**: يحتاج WiX إلى ترميز UTF-8 في ملف الترجمة، وإلى ترميز ANSI في معلومات الملخص. عولج كما في القسم 4.
3. **`@primevue/themes@4.5.4` مهجور** لصالح `@primeuix/themes`. لم يتم التغيير في هذه المهمة لأن الإصدار المطلوب هو PrimeVue 4، والانتقال يمكن أن يكون مهمة منفصلة.
4. **npm 12 يحجب سكربتات التثبيت** لـ `esbuild` و `vue-demi` أثناء `npm ci`. لا يؤثر على البناء (البناء ناجح محلياً وعلى CI)، ولم يُضَف أي `.npmrc` يتجاوز هذا السلوك.
5. **تحذير GitHub Actions**: `actions/checkout@v4` و `actions/setup-node@v4` تعمل على Node 20 المهجور. تحذير فقط، ولا يفشل البناء.
6. **لا يمكن تشغيل واجهة Tauri الرسومية داخل حاوية بدون شاشة**، لذلك التحقق البصري تم على نسخة الويب المبنية، وفحص الطبقة الخلفية تم عبر `cargo check/test/clippy` وبناء MSI الفعلي على Windows.

لا يوجد عائق يمنع المتابعة، ولم يُنشأ `BLOCKER.md`.

---

## 7. ما لم يُنفَّذ في هذه المهمة (مقصود)

- لا تسجيل دخول، لا طلبات شبكة، لا API بديل، لا قاعدة بيانات.
- لا بيانات تجريبية ولا حسابات.
- لا أسرار أو Tokens في المستودع (تم فحص الملفات قبل الـ commit).
- لم تُعدَّل أي ملفات Backend أو متجر Alalamia.

---

## 8. Git

```
36e75ff fix(msi): keep ANSI summary codepage for MSI summary information
7daccfe fix(msi): use UTF-8 WiX locale files for Arabic product name
d051ed4 chore: scaffold Tauri v2 + Vue 3 desktop foundation
```

تم الدفع إلى `origin/main`.

---

## 9. الخطوة التالية المقترحة

المهمة 1: تصميم هيكل التنقل وطبقة الاتصال بخدمات العالمية (بدون تنفيذ تسجيل الدخول)، مع إبقاء هذا الأساس كما هو.
