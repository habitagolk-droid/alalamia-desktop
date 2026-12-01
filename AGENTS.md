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

Live integration checks (need a running `platform-core`):

```bash
# HTTP-level script: all 18 routes plus failure paths
ALALAMIA_API_BASE_URL=http://127.0.0.1:8000 ALALAMIA_TEST_EMAIL=... ALALAMIA_TEST_PASSWORD=... \
  node scripts/verify-backend-integration.mjs

# Production client stack (ApiClient -> services -> parsers); skipped when unset
LIVE_API_BASE_URL=http://127.0.0.1:8000/api LIVE_EMAIL=... LIVE_PASSWORD=... \
  npx vitest run tests/live/backend.spec.ts
```

`tests/live/` captures `globalThis.fetch` at import time because `tests/setup.ts` blocks sockets in
a `beforeEach`; keep using the captured `realFetch` rather than the global inside that suite.
MSI output: `src-tauri/target/release/bundle/msi/*.msi` (ar-SA + en-US).

## Hard rules (project owner)

- The Alalamia backend is the source of truth. Never create a substitute backend, local operational database, seed data, demo accounts, endpoints, fields or permissions.
- `src/api/contracts.ts` registers only contracts backed by a real `platform-core` route (18 of them, documented in `docs/API_CONTRACT.md`). Calls without a registered contract must fail with `kind: "contract"` before any network access. Never guess an endpoint.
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

## Current state (as of 2026-12-01)

- `platform-core` is reachable locally at `http://127.0.0.1:8000/api`; `AUTH_CONTRACTS` is live and
  `AUTH_RUNTIME_ENABLED = true`. Login, session restore and logout work against it (verified by
  `tests/live/backend.spec.ts`, 8/8 green).
- 10 routes: dashboard, conversations, orders, products, customers, marketing, reports, team,
  stores, settings (plus `/login`). Modules read real data: customers (detail with consents/groups/
  conversations), orders (detail with line items), conversations (reply/assign/priority/close/reopen),
  notifications (detail), reports (store summary + staff activity), directory (stores/members).
- Known absent backend capabilities are shown, never faked: per-user notification read state,
  report CSV export, campaign send.
- Open code traps discovered the hard way:
  - `apiEnv` exported from `src/api` is the *live* runtime view and is replaced by `applyApiRuntime`. Anything that means "what the build compiled in" must use `buildApiEnv`; using `apiEnv` in `boot()` made a previous runtime URL get adopted as if it were a build default.
  - The setup wizard's checks must be evaluated against the *candidate* settings (`evaluateReadiness` with the URL being typed). Reading `lifecycle.readiness` made the `settings` item fail before the connection was saved, so `commit` could never be enabled.
  - `RouterLink` click navigation does not settle under jsdom in this shell (the guard runs, `push` resolves, but `currentRoute` stays). Shell specs assert the anchor `href` and drive the router with `router.push`; verify real clicking in a browser or in the built app.
  - An absent Boolean prop is cast to `false` in Vue. `LoginPage`'s `configured` needs
    `withDefaults(..., { configured: undefined })` plus `boolean | undefined`, otherwise sign-in is
    disabled in every build that does not pass the prop.
  - PrimeVue `DataTable` `row-click` does not fire in jsdom reliably. `SimpleTable` exposes an
    explicit per-row action column (`action-label-key`) that emits `select`, which is also the only
    keyboard-accessible path.
- Browser-only sign-in is impossible by design: without the Tauri runtime the session vault fails
  closed, so the login form refuses to persist a refresh token. Verify authenticated flows with the
  live Vitest suite or in the built desktop app, never through the page's dev server.
## Architecture map

- Start-up journey: `src/app/lifecycle.ts` (`AppPhase`, `SHELL_PHASES`, readiness, connection save/clear) is the only source of "where is the app". `src/App.vue` renders `ErpLayout` only in `SHELL_PHASES`; every other phase renders a public screen (setup / login / select-store / forbidden).
- Decisions: `src/router/guard.ts#decideNavigation` (pure, table-tested in `tests/unit/routerGuard.spec.ts`). `/setup` is reachable anonymously on purpose: a dead saved URL is exactly when the login form cannot help.
- Routes and sidebar: generated from one registry, `src/modules/registry.ts`; `src/router/navigation.ts` is a view over it. Adding a module = one registry entry.
- API: `src/api/client.ts` (single HTTP entry, timeout/abort/error taxonomy) -> `transport.ts` (fetch) -> `services/*` -> `contracts.ts`.
- Settings: `src/config/runtimeSettings.ts` (document shape, URL normalization, storage adapter: Tauri commands or browser fallback) + `src/config/connectionProbe.ts` (real `GET /v1/auth/me` probe that classifies 401-JSON as a healthy platform-core).
- UI: `src/layouts/ErpLayout.vue` wraps `RouterView`; sidebar `src/components/navigation/AppSidebar.vue` (permission filtered, registry order); offline banner via `src/composables/useNetworkState.ts`.
- i18n: `src/composables/useI18n.ts`; dictionaries `src/locales/*`; direction derived from locale (`ar` -> rtl).
- Tests: `tests/unit`, `tests/component`, helpers in `tests/helpers/renderApp.ts`, setup in `tests/setup.ts`.
- Tauri commands: `src-tauri/src/app.rs` (`app_metadata`) and `src-tauri/src/vault.rs` (credential store), registered in `lib.rs`.

## Platform control plane (devices + audit)

- Modules `devices` and `audit` live under `src/modules/devices` / `src/modules/audit`, are
  registered in the `platform` navigation group, and read through `src/services/platform.ts`
  (`/v1/management/devices`, `/v1/management/devices/{id}`, `.../state`, `/v1/management/audit-events`).
- These routes are **management-channel** surfaces: `platform.*` grants are issued only by
  `POST /v1/auth/management/login`. The business channel (`POST /v1/auth/login`) never returns them,
  even when the user holds a platform role assignment. Verify them with
  `LIVE_PLATFORM_EMAIL` / `LIVE_PLATFORM_PASSWORD` (or a pre-issued `LIVE_PLATFORM_TOKEN`) in
  `tests/live/backend.spec.ts`.
- Consequence: a platform operator has no stores, and `LoginPage` rejects a session with zero stores
  (`auth.error.storeMissing`). Until the shell gains a management-channel session path plus a
  store-optional shell, the platform modules are unreachable in the UI; they are covered by unit and
  component tests only.
- The management login is throttled at 6 requests/minute and every retry re-arms the window, so a
  throttled retry must wait longer than the window (61s) instead of looping.

## Reports

Task reports live at repo root: `TASK_N_REPORT.md`. They must state what was actually implemented, files changed, APIs used with sources, test results, what was not done, blockers, commit SHA, and CI status. Never mark an unverified feature complete.
