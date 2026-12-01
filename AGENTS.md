# AGENTS.md — Alalamia Desktop

Persistent context for agents working in this repository. Read this before changing code.

## Project

Tauri v2 + Rust + Vue 3 + TypeScript (strict) + Vite 5 + PrimeVue 4 + Tailwind 3 + Pinia + TanStack Vue Query.
Desktop ERP for `خدمة العملاء العالمية` (`shop.alalamia.desktop`), Arabic RTL, white background.
Do not upgrade the pinned stack without documented justification and approval.

## Commands

```bash
npm ci
npm run typecheck
npm run test          # Vitest, jsdom
npx vite build        # must run before any cargo command (tauri-build needs dist/)
cargo fmt   --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
cargo test  --manifest-path src-tauri/Cargo.toml
```

Rust/MSI are verified by GitHub Actions (`windows-latest`). On Linux the container needs
`libgtk-3-dev libwebkit2gtk-4.1-dev libsoup-3.0-dev` for `cargo test` to link.

Live integration check (needs a local `platform-core`):

```bash
ALALAMIA_API_BASE_URL=http://127.0.0.1:8000 ALALAMIA_TEST_EMAIL=... ALALAMIA_TEST_PASSWORD=... \
  node scripts/verify-backend-integration.mjs
```
MSI output: `src-tauri/target/release/bundle/msi/*.msi` (ar-SA + en-US).

## Hard rules (project owner)

- The Alalamia backend is the source of truth. Never create a substitute backend, local operational database, seed data, demo accounts, endpoints, fields or permissions.
- `src/api/contracts.ts` registers only contracts backed by a real `platform-core` route (17 of them, documented in `docs/API_CONTRACT.md`). Calls without a registered contract must fail with `kind: "contract"` before any network access. Never guess an endpoint.
- Session model: access token stays in memory (`src/auth/tokenHolder.ts`); the refresh token lives only in the OS credential store via Tauri commands in `src-tauri/src/vault.rs`. No `localStorage`, no file, no webview storage, and no silent 401 refresh — a 401 ends the session and the router sends the user to `/login`.
- Do not modify Alalamia backend files or the store database. No production writes without explicit approval.
- `mockTransport` is test-only and must never be wired to production.
- Never store passwords/tokens insecurely (no `localStorage`, no secrets in Git/`.env`/logs). Logging goes through `src/lib/redaction.ts`.
- Any real campaign send needs a documented API contract plus separate operational approval.

## Ownership / coordination

- Core Track owns: project scaffold, navigation shell, auth/session/permissions, dashboard, orders, products, customers, and the base API client/contract registry structure.
- Operations Track owns: conversations, marketing/notifications, reports, settings/devices, security/integrations, release testing.
- Do not edit files the other track is actively changing. Shared files needing coordination: `src/api/contracts.ts`, `src/api/contracts/auth.ts`, `src/api/index.ts`, `src/api/config.ts`, `src/lib/redaction.ts`, `src/lib/logger.ts`, `src/services/index.ts`, `src/router/index.ts`, `src/router/navigation.ts`, `src/locales/ar.ts`, `src/locales/en.ts`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `.github/workflows/ci.yml`, `package.json`.
- Adding a locale key means adding it to BOTH `ar.ts` and `en.ts` (`MessageKey` derives from `ar.ts`).
- Only flip `availability` from `placeholder` to `available` after the module reads real backend data and its tests pass.

## Current blocking state (as of 2026-11-28)

- No Alalamia backend API contract (no OpenAPI, no docs, no staging host) exists anywhere accessible.
- Core has an auth **structure** (`src/auth/*`, session store, deny-by-default permissions, route guard) but `AUTH_CONTRACTS` is empty and `AUTH_RUNTIME_ENABLED=false`, so no real session exists.
- Employees/roles, devices, notifications, campaigns, reports APIs are all absent; orders/products/customers modules are still placeholders.
- CSP in `src-tauri/tauri.conf.json` blocks external hosts (`connect-src 'self' ipc:`).
- Operations foundation exists in `src/operations/`: contract requirement catalog, readiness evaluator, operations i18n namespace, date-range helper, campaign-send policy, device-action policy, GET-only retry. The readiness panel is wired into conversations/marketing/reports/settings pages.
- `ModuleReadiness.contractsReady` means contracts are registered, never that the feature is usable. `summariseReadiness()` is the single source for required-contract totals; UI copy must say "contracts registered", not "ready".
- Standalone Operations UI (no contracts, no data): report range model/filter with local validation and midnight sync, campaign send policy with six guardrails and no send controls, device access policy limited to four documented actions, readiness totals/progress with accessible names. Arabic RTL and English LTR covered. Test suite: 37 files / 227 tests (212 before Phase 2). Phase 2 operations commit `b41db2e0ceec0ab9390d28bfa9fb598df93b7c02`, integrated with Core at `34b30fdef234e69f4a7d3516d8cdf3871a475427`; CI run `46200531586` succeeded (Frontend, Rust, Windows MSI 3,658,004 bytes). Last fully green run before Phase 2: `46198370565` on `180d9f4`.
- Security hardening: HTTPS-only API base URL (localhost exception), string-level secret redaction, repository secret/storage guard, and `SECURITY_REVIEW.md`. Session vault fails closed; no token storage or `Authorization` injection yet.
- Shared-file change requests are tracked in `OPERATIONS_HANDOFF.md`; none applied by the other track yet.
- See `OPERATIONS_ROADMAP.md` (gates, contract request matrix, expected files) and `OPERATIONS_ANALYSIS_REPORT.md` (evidence).

## Architecture map

- API: `src/api/client.ts` (single HTTP entry, timeout/abort/error taxonomy) -> `transport.ts` (fetch) -> `services/*` -> `contracts.ts`.
- UI: `src/layouts/ErpLayout.vue` wraps `RouterView`; 8 routes in `src/router/index.ts`; sidebar built from `src/router/navigation.ts`.
- i18n: `src/composables/useI18n.ts`; dictionaries `src/locales/*`; direction derived from locale (`ar` -> rtl).
- Tests: `tests/unit`, `tests/component`, helpers in `tests/helpers/renderApp.ts`, setup in `tests/setup.ts`.
- Tauri commands: `src-tauri/src/app.rs` (`app_metadata`), registered in `lib.rs`.

## Reports

Task reports live at repo root: `TASK_N_REPORT.md`. They must state what was actually implemented, files changed, APIs used with sources, test results, what was not done, blockers, commit SHA, and CI status. Never mark an unverified feature complete.
