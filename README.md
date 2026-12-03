# خدمة العملاء العالمية — تطبيق سطح المكتب

أساس تطبيق سطح مكتب لنظام إدارة الموارد (ERP) مبني على Tauri v2 و Vue 3، بواجهة عربية من اليمين إلى اليسار (RTL).
هذا المستودع يحتوي **الواجهة الأمامية ونواة Tauri فقط**؛ لا يتصل بأي Backend ولا يحتوي على API أو قاعدة بيانات أو بيانات تجريبية.

## التقنيات

| التقنية | الإصدار |
| --- | --- |
| Tauri | v2 |
| Rust | stable (edition 2021) |
| Vue | 3.5 |
| TypeScript | 5.9 (strict) |
| Vite | 5.4 (مثبّت على الإصدار 5) |
| PrimeVue | 4.5 + Aura theme |
| Tailwind CSS | 3.4 |
| Pinia | 3.0 |
| TanStack Query (Vue) | 5.108 |

هوية التطبيق:

- الاسم الظاهر: `خدمة العملاء العالمية`
- المعرّف (identifier): `shop.alalamia.desktop`
- اتجاه الواجهة: RTL (`<html lang="ar" dir="rtl">`)

## المتطلبات

- Node.js 22 (أو أحدث) و npm
- Rust stable عبر [rustup](https://rustup.rs)
- **Windows:** WebView2 (مثبّت مسبقاً في Windows 10/11) + Visual Studio Build Tools مع C++
- **Linux (للتطوير/الفحص فقط):**

  ```bash
  sudo apt-get update
  sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

## التشغيل

```bash
npm ci
npm run tauri dev
```

`npm run dev` يشغّل واجهة Vite فقط في المتصفح (بدون نواة Tauri)، لذلك تُعرض بيانات الهوية من القيم الافتراضية وحالة التشغيل «المتصفح».

## الفحص والبناء

```bash
npm run typecheck                              # vue-tsc + tsc (strict) للكود والاختبارات
npm run test                                   # اختبارات Vitest
npm run build                                  # فحص الأنواع + بناء Vite إلى dist/
cargo check --manifest-path src-tauri/Cargo.toml
cargo test  --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
```

`npm run build` يجب أن يسبق أي أمر cargo، لأن `tauri-build` يتحقق من وجود `dist/` (مجلد `frontendDist`).

## بناء مثبّت Windows (MSI)

على جهاز Windows:

```powershell
npm ci
npm run tauri build -- --bundles msi
```

الناتج:

```
src-tauri\target\release\bundle\msi\<product>.msi
```

إعدادات MSI موجودة في `src-tauri/tauri.conf.json` ضمن `bundle.windows`:

- `targets: ["msi"]`
- `webviewInstallMode: downloadBootstrapper` (يُنزّل WebView2 إذا لم يكن مثبتاً)
- WiX languages: `ar-SA`, `en-US` عبر ملفات `src-tauri/wix/*.wxl` (تُعرّف `Codepage="utf-8"` حتى يقبل WiX الاسم العربي)
- قالب WiX مخصّص: `src-tauri/wix/main.wxs` (منسوخ من `tauri-bundler` للإصدار 2.13.0) ويفصل بين ترميزين:
  - `Product/@Codepage = !(loc.TauriCodepage)` أي `65001` (UTF-8) لقاعدة بيانات MSI، فتبقى الأحرف العربية سليمة.
  - `Package/@SummaryCodepage = 1256` (ANSI عربي) لأن Summary Information لا يقبل `65001` (خطأ LGHT0349)، و`1256` يحفظ العربية في بيانات الملخّص أيضاً.

  عند ترقية `@tauri-apps/cli` يجب إعادة مزامنة القالب مع `crates/tauri-bundler/src/bundle/windows/msi/main.wxs` من الوسم المطابق، مع إبقاء هذين السطرين.

التثبيت غير موقّع رقمياً؛ لإصدار إنتاج موقّع يجب إعداد شهادة توقيع خارج المستودع (لا تُخزَّن أي سرية هنا).

## البنية

```
.
├─ .github/workflows/ci.yml      # فحص واختبار وبناء على Ubuntu + بناء MSI على Windows
├─ index.html                    # نقطة الدخول (RTL)
├─ vitest.config.ts              # إعداد اختبارات Vitest (jsdom)
├─ tests/                        # اختبارات الوحدة والمكوّنات
├─ src/
│  ├─ App.vue                    # يعرض ErpLayout فقط
│  ├─ main.ts                    # Vue + Pinia + Router + PrimeVue + Vue Query
│  ├─ api/                       # عميل HTTP المركزي
│  │  ├─ client.ts               # مهلة، إلغاء، توحيد الأخطاء، تسجيل آمن
│  │  ├─ transport.ts            # ناقل fetch (الناقل الوحيد للإنتاج)
│  │  ├─ errors.ts               # تصنيف أخطاء API
│  │  ├─ contracts.ts            # سجل عقود الـ Backend (فارغ عن قصد)
│  │  ├─ config.ts               # قراءة متغيرات البيئة والتحقق منها
│  │  └─ testing/mockTransport.ts# ناقل وهمي للاختبارات فقط
│  ├─ services/                  # Orders, Products, Customers, Conversations
│  ├─ composables/               # useI18n, useConnectionState, useDocumentLocale
│  ├─ components/                # navigation/ (الشريط الجانبي والعلوي) و ui/
│  ├─ layouts/ErpLayout.vue      # الهيكل: RTL + شريط جانبي + شريط علوي + مساحة عمل
│  ├─ modules/                   # 8 وحدات، كل وحدة في مجلدها
│  ├─ router/                    # المسارات + تعريف مجموعات التنقل
│  ├─ locales/                   # قواميس ar/en ذات مفاتيح مسطّحة مُتحقق منها نوعياً
│  ├─ stores/app.ts              # حالة الهيكل (اللغة، طي القائمة)
│  ├─ lib/                       # logger + redaction + كشف بيئة Tauri
│  └─ style.css                  # Tailwind
└─ src-tauri/
   ├─ Cargo.toml
   ├─ tauri.conf.json            # الهوية، النافذة، حزمة MSI
   ├─ capabilities/default.json  # صلاحيات Tauri v2
   ├─ icons/                     # أيقونات التطبيق + logo.png المصدر
   └─ src/{main.rs, lib.rs, app.rs}  # النواة وأمر app_metadata
```

## هيكل التنقل

المسارات الثمانية معرّفة في `src/router/index.ts`، وتُبنى القائمة الجانبية من `src/router/navigation.ts`:

| المسار | الوحدة | الحالة |
| --- | --- | --- |
| `/` | لوحة التحكم | تعرض حالة التطبيق وإعداد الاتصال فقط |
| `/orders` | الطلبات | هيكل + Empty State |
| `/products` | المنتجات | هيكل + Empty State |
| `/customers` | العملاء | هيكل + Empty State |
| `/conversations` | المحادثات | هيكل + Empty State |
| `/marketing` | الإشعارات والحملات | هيكل + Empty State |
| `/reports` | التقارير | هيكل + Empty State |
| `/settings` | الإعدادات | لغة الواجهة + عرض إعداد الاتصال |

الوحدات ذات الحالة "هيكل" تعرض شارة صريحة «غير متاحة بعد» ولا تعرض أي سجلات أو أرقام أو رسوم.

## متغيرات البيئة

| المتغير | الوصف | الافتراضي |
| --- | --- | --- |
| `VITE_ALALAMIA_API_BASE_URL` | عنوان Backend العالمية (http/https) | غير مضبوط |
| `VITE_ALALAMIA_API_TIMEOUT_MS` | مهلة الطلب بالمللي ثانية (1000–120000) | 15000 |

انسخ `.env.example` إلى `.env` عند الحاجة. لا تُخزَّن أي أسرار في `.env` ولا في المستودع.

## طبقة الاتصال

- `src/api/client.ts` هو نقطة الاتصال الوحيدة: بناء العنوان، المهلة، الإلغاء عبر `AbortSignal`، وتوحيد الأخطاء (`http`, `network`, `timeout`, `aborted`, `parse`, `not-configured`, `contract`).
- `src/api/contracts.ts` **لا يحتوي أي Endpoint**، لأن عقود Backend العالمية غير موثّقة في هذا المستودع. أي استدعاء بدون عقد موثّق يفشل بـ `kind: "contract"` قبل الوصول إلى الشبكة، بدل اختراع مسار.
- `src/services/` يفصل الخدمات حسب المجال، وتقبل سجل عقود صريحاً يمكن تمريره في الاختبارات.
- السجلات لا تحتوي أي جسم طلب أو ترويسات أو رموز أو قيم استعلام (`src/lib/redaction.ts`).

## الاختبارات

```bash
npm run test        # Vitest: وحدة + مكوّنات (jsdom)
npm run test:watch  # وضع المراقبة
```

التغطية الحالية:

- التنقل بين الوحدات الثمانية وبقاء الهيكل ثابتاً.
- اتجاه RTL والعناوين العربية، وتبديل اللغة إلى الإنجليزية و LTR.
- حالات Empty State وشارة «غير متاحة بعد».
- أخطاء API: HTTP، شبكة، JSON غير صالح، مهلة، إلغاء، وعدم تكوين العنوان.
- منع أي طلب حقيقي أثناء الاختبارات (يُستبدل `fetch` ببديل يفشل فوراً).
- عدم ظهور كلمات المرور أو الرموز أو الأجسام في السجلات.

## الفحص الآلي (CI)

`.github/workflows/ci.yml` يعمل عند الدفع إلى `main` وعند طلبات الدمج:

1. **Frontend:** `npm ci` ثم فحص TypeScript ثم `npm run test` ثم `vite build`.
2. **Rust:** تثبيت مكتبات Linux، ثم `cargo fmt --check` و`cargo clippy -D warnings` و`cargo check` و`cargo test`.
3. **Windows MSI:** `npx tauri build --bundles msi` مع رفع ملف MSI كأثر (artifact).

## الأمان

- لا توجد أسرار أو كلمات مرور أو Tokens في المستودع.
- لا يوجد اتصال بشبكة أو Backend في هذه المرحلة.
- ملفات `.env` مستثناة عبر `.gitignore`؛ استخدم `.env.example` عند الحاجة لاحقاً.
