# خدمة العملاء العالمية — تطبيق سطح المكتب

تطبيق سطح مكتب لخدمة العملاء مبني على Tauri v2 و Vue 3، بواجهة عربية من اليمين إلى اليسار (RTL).
هذا المستودع يحتوي **الواجهة الأمامية ونواة Tauri فقط**، ويتكامل مع الـ Backend الرسمي
`habitagolk-droid/platform-core` عبر `/api/v1`. لا يحتوي على API أو قاعدة بيانات بديلة،
ولا على بيانات أو حسابات تجريبية، ولا على أي سر.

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

التثبيت غير موقّع رقمياً؛ لإصدار إنتاج موقّع يجب إعداد شهادة توقيع خارج المستودع (لا تُخزَّن أي سرية هنا).

## البنية

```
.
├─ .github/workflows/ci.yml      # فحص واختبار وبناء على Ubuntu + بناء MSI على Windows
├─ docs/API_CONTRACT.md          # عقد المسارات المتحقَّق منه من platform-core
├─ docs/INTEGRATION_TEST_REPORT.md
├─ scripts/verify-backend-integration.mjs  # فحص حي لـ22 مساراً/سلوكاً
├─ index.html                    # نقطة الدخول (RTL)
├─ vitest.config.ts              # إعداد اختبارات Vitest (jsdom)
├─ tests/                        # اختبارات الوحدة والمكوّنات
├─ src/
│  ├─ App.vue                    # يختار بين الهيكل والشاشات العامة حسب مرحلة التشغيل
│  ├─ main.ts                    # Vue + Pinia + Router + PrimeVue + Vue Query + boot
│  ├─ app/lifecycle.ts           # مخزن دورة حياة التطبيق (المرحلة، الاتصال، الجاهزية)
│  ├─ api/                       # عميل HTTP المركزي
│  │  ├─ client.ts               # مهلة، إلغاء، توحيد الأخطاء، تسجيل آمن
│  │  ├─ transport.ts            # ناقل fetch (الناقل الوحيد للإنتاج)
│  │  ├─ errors.ts               # تصنيف أخطاء API
│  │  ├─ contracts.ts            # سجل عقود الـ Backend (17 عقداً متحقَّقاً)
│  │  ├─ contracts/auth.ts       # عمليات المصادقة + `source` لكل عقد
│  │  ├─ config.ts               # قراءة متغيرات البيئة والتحقق منها
│  │  └─ testing/mockTransport.ts# ناقل وهمي للاختبارات فقط
│  ├─ auth/                      # عقد المصادقة، حفظ رمز التجديد، حالة الجلسة
│  ├─ queries/                   # مفاتيح ومحوّلات TanStack Query
│  ├─ operations/                # كتالوج العمليات وجاهزية العقود
│  ├─ services/                  # Orders, Products, Customers, Conversations
│  ├─ composables/               # useI18n, useConnectionState, useDocumentLocale
│  ├─ components/                # navigation/ (الشريط الجانبي والعلوي) و ui/
│  ├─ layouts/ErpLayout.vue      # الهيكل: RTL + شريط جانبي + شريط علوي + مساحة عمل
│  ├─ modules/                   # 10 وحدات + setup/ و auth/ — والسجل registry.ts
│  ├─ config/                    # وثيقة الإعدادات المحلية + فحص الاتصال الحقيقي
│  ├─ router/                    # المسارات + الحرس (guard.ts) + تلميحات الصلاحيات
│  ├─ locales/                   # قواميس ar/en ذات مفاتيح مسطّحة مُتحقق منها نوعياً
│  ├─ stores/app.ts              # حالة الهيكل (اللغة، طي القائمة)
│  ├─ lib/                       # logger + redaction + كشف بيئة Tauri
│  └─ style.css                  # Tailwind
└─ src-tauri/
   ├─ Cargo.toml
   ├─ tauri.conf.json            # الهوية، النافذة، حزمة MSI
   ├─ capabilities/default.json  # صلاحيات Tauri v2
   ├─ icons/                     # أيقونات التطبيق + logo.png المصدر
   └─ src/{main.rs, lib.rs, app.rs, vault.rs}  # النواة، app_metadata، مخزن رمز التجديد
```

## هيكل التنقل

المسارات مصدرها `src/modules/registry.ts` (سجل واحد للرابط والصلاحية والواجهة)، وتُبنى منه
القائمة الجانبية في `src/components/navigation/AppSidebar.vue`، ويحرسها `src/router/guard.ts`:

| المسار | الوحدة | الصلاحية |
| --- | --- | --- |
| `/setup` | معالج التهيئة (متاح بلا جلسة لإصلاح الاتصال) | — |
| `/login` | تسجيل الدخول | — |
| `/select-store` | اختيار المتجر بعد الدخول | — |
| `/forbidden` | صلاحية غير كافية | — |
| `/` | لوحة التحكم | أي جلسة |
| `/conversations` | المحادثات | `conversations.read` |
| `/customers` | العملاء | `customers.read` |
| `/orders` | الطلبات | `orders.read` |
| `/products` | المنتجات | `products.read` |
| `/stores` | المتاجر | أي جلسة |
| `/team` | الفريق | `members.read` |
| `/marketing` | الإشعارات والحملات | `notifications.read` |
| `/reports` | التقارير | `reports.read` |
| `/settings` | الإعدادات | أي جلسة |

الحرس يقرر المسار من مرحلة التشغيل: بلا اتصال محفوظ → `/setup`، وجلسة مجهولة → `/login`،
وجلسة بلا متجر محدد → `/select-store`، وبلا صلاحية → `/forbidden`. لا تُعرض صفحة وحدة إلا
لجلسة تحمل صلاحيتها، ولا يظهر الهيكل قبل اكتمال التهيئة والدخول.

كل صفحة موارد تعرض واحدة من خمس حالات صريحة: تحميل، خطأ قابل للإعادة، خطأ غير قابل
للإعادة، جلسة غير صالحة، أو فارغ — ولا تعرض أي رقم أو سجل غير قادم من الـ Backend.

الوحدات ذات الحالة "هيكل" تعرض شارة صريحة «غير متاحة بعد» ولا تعرض أي سجلات أو أرقام أو رسوم.

## أول تشغيل

1. يفتح التطبيق على معالج التهيئة `/setup`: عنوان `platform-core` (مثل
   `https://api.alalamia.sa/api`)، ويُختبر الاتصال فعلياً قبل الحفظ. أي عنوان غير مشفّر خارج
   `localhost` يُرفض، وأي فشل شبكة يُعرض بسببه دون ادّعاء نجاح.
2. بعد الحفظ يُنتقل إلى `/login`. لا يوجد أي حساب أو بيانات مبدئية في التطبيق.
3. إن كان للجلسة أكثر من متجر يُطلب اختيار المتجر، ثم يُفتح الهيكل.
4. لتغيير الخادم لاحقاً: زر «تغيير الاتصال» في شاشة الدخول، أو صفحة الإعدادات بعد الدخول.

## التكامل مع الـ Backend

- العقد الكامل المتحقَّق منه: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).
- تقرير الاختبار الحي: [`docs/INTEGRATION_TEST_REPORT.md`](docs/INTEGRATION_TEST_REPORT.md).
- الدخول يستخدم `POST /api/v1/auth/login` بترويسة `X-Client-Mode: desktop`، فيُعاد رمز تجديد
  يُحفظ في **مخزن اعتماد نظام التشغيل** (Windows Credential Manager عبر Tauri) ولا يُكتب في
  `localStorage` أو ملف أو WebView. رمز الوصول يبقى في الذاكرة فقط.
- الجلسة تُستعاد عند الإقلاع بتدوير رمز التجديد (`POST /api/v1/auth/refresh`)، وأي 401 أثناء
  الاستخدام يُعيد المستخدم إلى شاشة الدخول (لا تجديد صامت).
- الصلاحيات تُقرأ من `/api/v1/auth/me`؛ لا يعرّف العميل أي صلاحية بنفسه.
- عنوان الـ Backend يُضبط وقت البناء عبر `VITE_ALALAMIA_API_BASE_URL`، ويجب إضافة أصله إلى
  `connect-src` في `src-tauri/tauri.conf.json` قبل الإصدار.

### فحص التكامل الحي

```bash
# يشغّل 22 فحصاً على مسارات المصادقة والمجالات. لا يخزّن بيانات الدخول.
ALALAMIA_API_BASE_URL=http://127.0.0.1:8000 \
ALALAMIA_TEST_EMAIL=<حساب محلي> \
ALALAMIA_TEST_PASSWORD=<كلمة المرور المحلية> \
node scripts/verify-backend-integration.mjs
```

## متغيرات البيئة

| المتغير | الوصف | الافتراضي |
| --- | --- | --- |
| `VITE_ALALAMIA_API_BASE_URL` | عنوان Backend العالمية (http/https) | غير مضبوط |
| `VITE_ALALAMIA_API_TIMEOUT_MS` | مهلة الطلب بالمللي ثانية (1000–120000) | 15000 |

انسخ `.env.example` إلى `.env` عند الحاجة. لا تُخزَّن أي أسرار في `.env` ولا في المستودع.

## طبقة الاتصال

- `src/api/client.ts` هو نقطة الاتصال الوحيدة: بناء العنوان، المهلة، الإلغاء عبر `AbortSignal`، وتوحيد الأخطاء (`http`, `network`, `timeout`, `aborted`, `parse`, `not-configured`, `contract`).
- `src/api/contracts.ts` يسجّل 17 عقداً فقط، كل عقد منها مأخوذ من مسار حقيقي في `platform-core`
  ومذكور في `docs/API_CONTRACT.md`. أي استدعاء بدون عقد مسجَّل يفشل بـ `kind: "contract"` قبل
  الوصول إلى الشبكة، بدل اختراع مسار.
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
- المصادقة: بناء جسم الدخول، تدوير رمز التجديد، حذفه عند 401، والتنظيف عند الخروج.
- الصفحات: عرض صفوف حقيقية، حالات فارغة/خطأ/جلسة منتهية، وإخفاء أزرار الرد عند غياب الصلاحية.
- تفاصيل العميل/الطلب/الإشعار، جدول نشاط الفريق في التقارير، وشريط «لا اتصال».
- إجراءات المحادثة: تغيير الأولوية، تأكيد الإغلاق قبل تنفيذه، وإعادة الفتح.

### اختبار تكامل حي (اختياري)

`tests/live/backend.spec.ts` يشغّل طبقة العميل الإنتاجية (ApiClient → services → parsers) مقابل
Backend فعلي. يُتخطّى تلقائياً ما لم تُضبط المتغيرات، فلا يتصل CI بأي خادم:

```bash
LIVE_API_BASE_URL="http://127.0.0.1:8000/api" \
LIVE_EMAIL="<account>" LIVE_PASSWORD="<password>" \
npx vitest run tests/live/backend.spec.ts
```

يشمل: الدخول، قوائم وتفاصيل العملاء/الطلبات/الإشعارات، ملخص المتجر، دليل المتاجر والأعضاء،
وحالة التكامل، ودورة أولوية/إغلاق/إعادة فتح محادثة مع إرجاع الحالة الأصلية.

> تسجيل الدخول في المتصفح غير ممكن عن قصد: رمز التجديد يُحفظ في مخزن بيانات الاعتماد في النظام
> (Windows Credential Manager) عبر أوامر Rust، وأي بيئة بلا مخزن آمن تفشل مغلقة بلا بديل.

## الفحص الآلي (CI)

`.github/workflows/ci.yml` يعمل عند الدفع إلى `main` وعند طلبات الدمج:

1. **Frontend:** `npm ci` ثم فحص TypeScript ثم `npm run test` ثم `vite build`.
2. **Rust:** تثبيت مكتبات Linux، ثم `cargo fmt --check` و`cargo clippy -D warnings` و`cargo check` و`cargo test`.
3. **Windows MSI:** `npx tauri build --bundles msi` مع رفع ملف MSI كأثر (artifact). إذا ضبطت
   متغير المستودع `ALALAMIA_API_BASE_URL` (Variables وليس Secrets) يُدمج العنوان في المثبّت.

## الأمان

- لا توجد أسرار أو كلمات مرور أو Tokens في المستودع.
- الاتصال بالشبكة محصور في الـ Backend المضبوط عبر `VITE_ALALAMIA_API_BASE_URL`؛ في اختبارات
  Vitest يُستبدل `fetch` ببديل يفشل فوراً فلا يخرج أي طلب حقيقي.
- ملفات `.env` مستثناة عبر `.gitignore`؛ استخدم `.env.example` عند الحاجة لاحقاً.
