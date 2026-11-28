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

`npm run dev` يشغّل واجهة Vite فقط في المتصفح (بدون نواة Tauri)، لذلك تظهر حالة "تعذّر قراءة بيانات التطبيق من النواة".

## الفحص والبناء

```bash
npm run typecheck                              # vue-tsc + tsc (strict)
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
├─ .github/workflows/ci.yml      # فحص وبناء على Ubuntu و Windows + أثر MSI
├─ index.html                    # نقطة الدخول (RTL)
├─ src/
│  ├─ App.vue                    # الهيكل العام للواجهة
│  ├─ main.ts                    # Vue + Pinia + PrimeVue + Vue Query
│  ├─ lib/tauri.ts               # كشف بيئة Tauri
│  ├─ queries/appMetadata.ts     # استعلام TanStack Query لبيانات التطبيق
│  ├─ stores/app.ts              # متجر Pinia لحالة الواجهة
│  └─ style.css                  # Tailwind
└─ src-tauri/
   ├─ Cargo.toml
   ├─ tauri.conf.json            # الهوية، النافذة، حزمة MSI
   ├─ capabilities/default.json  # صلاحيات Tauri v2
   ├─ icons/                     # أيقونات التطبيق + logo.png المصدر
   └─ src/{main.rs, lib.rs}      # النواة وأمر app_metadata
```

## الفحص الآلي (CI)

`.github/workflows/ci.yml` يعمل عند الدفع إلى `main` وعند طلبات الدمج:

1. **Frontend:** `npm ci` ثم فحص TypeScript ثم `vite build`.
2. **Rust:** تثبيت مكتبات Linux، ثم `cargo fmt --check` و`cargo clippy -D warnings` و`cargo check` و`cargo test`.
3. **Windows MSI:** `npx tauri build --bundles msi` مع رفع ملف MSI كأثر (artifact).

## الأمان

- لا توجد أسرار أو كلمات مرور أو Tokens في المستودع.
- لا يوجد اتصال بشبكة أو Backend في هذه المرحلة.
- ملفات `.env` مستثناة عبر `.gitignore`؛ استخدم `.env.example` عند الحاجة لاحقاً.
