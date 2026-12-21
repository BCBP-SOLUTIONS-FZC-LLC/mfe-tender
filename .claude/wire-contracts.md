# Wire Contracts

What crosses this remote's boundary: to the shell, the browser, storage, telemetry and operators. The versioned subset is [`VERSIONING.md`](../VERSIONING.md) § *What counts as the runtime contract*. Nothing here is generated; the tests named in each section pin it.

## Container (web-shell → this remote)

| Item | Value | Pinned by |
|---|---|---|
| Remote name / manifest key | `tenders` (`APP_ID`, `shared/constants/app.ts`) | `test/integration/remote-entry.test.tsx` |
| Container global | `var __platform_mfe_tenders`, defined synchronously (preset `containerName('tenders')`) | same; `smoke-tests.sh` |
| Expose | `./App` → `src/App.tsx` | same |
| Consumed shared modules | `react`, `react/jsx-runtime`, SDK `auth`, `config`, `http`, `i18n`, `logging`, `metrics`, `nav`, `problem`, `react`, `storage`; never `core`; `react-router-dom` bundled, not shared | same |
| SDK pin | `frontend-sdk`, `webpack-preset`, `eslint-plugin` all `1.0.0-alpha.11` exactly (web-shell's); peer `^1.0.0-alpha.11`; never bundled (`import: false`) | `SdkVersionPlugin`, `test/unit/sdk/dependency-rules.test.ts` |
| Props | `userLabel?: string`, `onLogout?: () => void` | `test/unit/app/remote.test.tsx` (accepted, ignored) |
| Routes | `/t/:slug/tenders/*` (screens in [`api-reference.md`](api-reference.md)) | `test/e2e/app-flows.test.tsx` |
| Lazy chunks | JS and CSS pinned by sha384 (`integrity`), loaded from the remote's public path (`__webpack_require__.p`) | integration test |

`dist/remote-manifest-entry.json` (written by `config/remote-manifest-entry.mjs`): `{ "tenders": { "entry": "remoteEntry.js", "version", "ownerDomain": "tender_management", "integrity": "sha384-…" } }`. The shell's manifest makes `entry` absolute and sets `ownerDomain: tender_management` (otherwise the counters do not register).

## Browser Storage (through the SDK only)

`storage('tenders')` is namespaced by the SDK per workspace and cleared by the SDK's sign-out. Signed out (standalone), the SDK refuses writes; `tender-edits.ts` catches that and keeps the change in memory until reload.

| Key | Area | Owner | Holds |
|---|---|---|---|
| `tender.patches` | local | `infrastructure/storage/tender-edits.ts` | `{ [tenderId]: TenderPatch }` |
| `tender.lists` | local | same | `{ [key]: rows }`, keys `intake.packages` and `<tenderId>.<list>` |
| `appTheme`, `themeMode` | local | `shared/ui/theme/themeMode.ts` | the chosen theme; `themeMode` only for the aura light/dark themes |
| `draft.<tenderId>.<key>` / `draft.<key>` | session | `shared/hooks/useDraft.ts` | an unsent text field, written just before an SDK redirect (`useBeforeAuthRedirect`) and removed once restored |

No raw `localStorage` / `sessionStorage`, no credential-like key, no token anywhere (`npm run lint`, `dependency-rules.test.ts`).

## Requests

None of its own: there is no tenders API yet and this remote sends no `fetch`. When one exists it goes through the SDK's `createApiClient` / `useApiClient` (route templates, no identity headers, the token only to the page origin). This remote never sets `Authorization` or `x-user-id`, `x-tenant-id`, `x-tenant-roles`, `x-departments`, `x-plan`, `x-feature-flags`, `x-residency-mode`.

## Runtime Config and Build Args

| Input | Where | Read by |
|---|---|---|
| `/config/runtime.json` (SDK `RuntimeConfigSchema`, strict) | standalone page only; inside the shell, the shell's | `app/bootstrap/standalone.ts` (`timeoutMs: 5000`); `auth.signInUrl`, `auth.workspacePathPrefix`, `i18n.supportedLocales` |
| `environment` in `/config/runtime.json` | each deployment's file (else `local` on the dev server, `prod` in a build) | standalone identity |
| `BUILD_VERSION` | build arg (else `npm_package_version`) | standalone identity, manifest entry |

The image ships `public/config/runtime.json` (client `tender-web`, no `environment`, no `signInUrl`); each deployment mounts its own. Everything here is public. Pinned by `test/unit/app/runtime-config-files.test.ts`, `standalone-*.test.ts`, and `test/integration/remote-entry.test.tsx` (nothing environment-specific in the bundle).

## Telemetry

Through the SDK only (`getServiceMeter`, `getLogger`); export is the shell's (`/otel`). Standalone starts no telemetry.

| Metric | Labels (closed sets in `domain/events/tender-events.ts`) |
|---|---|
| `tender_management_tenders_llm_calls_total`, `…_llm_call_duration_seconds` (histogram, `request_duration` buckets) | `operation` ∈ `LLM_OPERATIONS` (6), `outcome` ∈ `success`, `error` |
| `tender_management_tenders_actions_total` | `action` ∈ `TENDER_ACTIONS` (23), `outcome` ∈ `success`, `failure` |
| `tender_management_tenders_step_up_required_total` | `action` ∈ `bid_decision`, `access_restrict`, `access_grant`, `access_revoke` |
| `tender_management_tenders_loads_total`, `…_load_duration_seconds` (histogram, `request_duration` buckets) | `resource` ∈ `tender_list`, `tender_detail`, `intake`, `workspace_register`, `stage_runs`, `stage_activity`; `outcome` ∈ `success`, `error` |

The SDK adds `domain`, `service`, `environment`. Logs: `warn` `tender data failed to load` (`{ error }`), `warn` `tender metrics disabled` (once per cause), the standalone `runtime config unavailable…` warning. Inventory, SLOs and runbooks: [`docs/observability.md`](../docs/observability.md); rules, SLOs and dashboard: `monitoring/`. Pinned by `test/unit/metrics`, `test/unit/monitoring`, `npm run metrics-check`, `npm run rules-check` / `dashboards-check`, `Validate / Metrics`.

## Image (nginx, port 8080, uid 101)

| Path | Response |
|---|---|
| `GET /healthz` | `ok` |
| `GET /remoteEntry.js` | `no-cache`, `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin` |
| `/<name>.<16 hex>.(js\|css)`, `/assets/*` (`^~`) | `public, max-age=31536000, immutable`, CORS `*`, CORP `cross-origin`; 404 when absent |
| `GET /config/runtime.json` | `no-cache`; 404 when absent |
| `*.map` (anywhere) | 404 (and not in the image) |
| Dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` (other files) | 404 |
| A path ending in a static-asset extension | the file, `no-cache`; 404 when absent |
| `/`, any other path (app routes, dotted ones included) | `index.html` (`id="app"`), document headers |

The SPA rows are the platform's rule (platform-reactcommon `examples/cloudfront/spa-rewrite.js`), as mfe-dashboard's `nginx/default.conf`; `test/browser/server.ts` follows them. The served files are root-owned (no `--chown`).

Every response except the `*.map` 404: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. The document's CSP (`nginx/document-headers.conf`): `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` — no inline script or style, no third-party origin, self-hosted fonts. Inside the shell, the shell's document and CSP apply. Pinned by `test/smoke/deployment.test.ts`, `smoke-tests.sh`, `test/browser`.
