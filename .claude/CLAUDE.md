# CLAUDE.md

Guidance for Claude Code in **mfe-tender**, the tenders remote (`tenders`) that web-shell loads. Detail lives in the files under [See Also](#see-also); this file is what must always be in context.

## What This Repo Is

A Module Federation **remote**, container `tenders`, exposing `./App` (`src/App.tsx`, which only re-exports `src/app/routes/index.tsx`). web-shell (`app1`) loads `remoteEntry.js` with the platform SDK's `loadRemote` and mounts `App` at `/t/<slug>/tenders/*`. The same code also runs standalone (`npm run dev`, port 5003; the image's `/`, which redirects to `/tenders`). Screens C1–C8 and C12–C17; drafting (C9–C11) is a separate remote.

React 19, React Router 7, Tailwind 4 + daisyUI 5, Rsbuild 2 (Rspack) with `@bcbp-solutions-fzc-llc/webpack-preset/rsbuild`, Vitest 5 + happy-dom, Playwright, nginx image on port 8080. Node 26 in CI and the image (`.nvmrc`; `engines` `>=22`), npm. Packages `@bcbp-solutions-fzc-llc/*` come from **GitHub Packages**: `export NODE_AUTH_TOKEN=$(gh auth token)` before `npm ci` / `npm install`.

**Status (2026-12-02):** merged to `main` (PR #2, `a444a93`; CI green, image pushed and signed); release `0.1.0` prepared on `release/v0.1.0` (`package.json` `0.1.0`, CHANGELOG section cut), tagging pending (`/release-status 0.1.0` finishes this line once `v0.1.0` is published); not deployed. Host: web-shell `v0.6.0` or later (its sidebar draws the Tenders sub-menu) (`v0.4.0` was the first release with `/t/<slug>/tenders/*`). Platform packages `1.0.0-alpha.11` (web-shell `v0.6.0`'s version): never ahead of the shell that loads this remote. The tree follows the constitution's layers with a `TenderRepository` port and injected adapters (ADR 0004, 0005); all tests live in `test/` in mfe-dashboard's layout. Data is fixtures (`src/infrastructure/api/tender-fixtures.ts`); signed-in edits persist in SDK storage; no tenders API is called. The docs follow iam-org-membership's depth: ARCHITECTURE (14 diagrams, the runtime flows), README (screens and actions catalogue, running inside web-shell), VERSIONING (runtime contract, deploy procedure), CONTRIBUTING (how to add a rule, an action, a step-up action, a dependency update). Markdown-only PRs get no required checks (`ci.yml` ignores `**.md`). Open items: [`docs/lld/mfe-tender-lld.md`](../docs/lld/mfe-tender-lld.md) §15 and CHANGELOG `[Unreleased]` → Known gaps.

**Owns:** the tender screens (list, intake, workspace: overview, documents, key information, risk/bid, stages, deliverables, gaps, clarifications, decisions, submission, access, activity), the remote's chrome (sidebar, search, theme, user menu), the `tenders` catalogue, the domain rules and `TenderRepository` port, the Tier 3 counters `tender_management_tenders_*`, the nginx image.

**Does NOT own:** sign-in, MFA, tokens, session, sign-out, workspace slug (SDK `/auth` in web-shell); roles and the role → permission map (web-shell `src/domain/rules/permissions.ts`); authorisation (the APIs; UI checks are hints); a tenders API; the remote manifest, SRI and kill switch (web-shell + SDK `/mfe`); Tier 1 browser metrics and `/otel` export; hosting in an environment.

## Common Commands

```bash
npm ci                     # needs NODE_AUTH_TOKEN (read:packages)
npm run dev                # http://localhost:5003 (strictPort; remote + standalone)
npm test                   # Vitest: unit, integration (builds the remote), e2e
npm run test-unit | test-integration | test-e2e | test-contract
npm run test:ci            # coverage + 95% gate + every src/domain file >95% (.github/scripts/coverage-gate.mjs)
npm run lint               # ESLint with the platform rules and the layer rules
npm run arch-lint          # component map (dependency-cruiser, .dependency-cruiser.cjs)
npm run typecheck          # tsc over src and test (tsconfig.test.json)
npm run build              # tsc, then both Rsbuild environments into dist/
npm run test-browser       # after a build: Playwright in Chromium, Firefox and WebKit (test/browser)
```

One test: `npx vitest run test/unit/authz/tender-access.test.tsx -t "viewer"`. Full list: [`operations.md`](operations.md).

## Critical Rules (do not break)

- **Layers (Frontend Architecture Constitution, ADR 0004/0005):** `src/app` (composition root) → `src/presentation` → `src/application` → `src/domain`; `src/infrastructure` implements the domain's `TenderRepository` and telemetry ports; `src/shared` depends on nothing of ours. Rules go in `domain/rules/tender-rules.ts` (`plan*`, returning `{ ok, patch }` or `{ ok: false, failure }`; "today" and "now" are inputs, never read inside a rule; pages never decide an outcome themselves), use cases in `application/{queries,commands}` (no React, browser or SDK runtime), data access behind `domain/repositories/tender-repository.ts` with its implementation in `infrastructure/` and its wiring only in `app/providers/composition.ts`. Pages and hooks get the repository and telemetry from `TenderServicesProvider` (`presentation/features/tender/services.tsx`), never by importing `infrastructure/` or `app/providers/`. `npm run arch-lint` (13 components, each with its own allowed packages) and `test/unit/architecture/{layers,arch-lint,layer-rules}.test.ts` enforce it; a new folder or module is added to a component in `.dependency-cruiser.cjs` in the same PR. Server state through the SDK's `useApi` (ADR 0002); TanStack Query is allowed in `src/presentation` and `src/app` only, for the Workflow reads (ADR 0007, `tanstack-query-only-in-presentation-and-app`); adding SWR, axios, ky or Zustand needs a new ADR (arch-lint refuses them).
- **Use the platform SDK; never reimplement it.** User, sign-out, permissions (`Can`), read-only, step-up, data loading (`useApi`), messages (`useT`), dates and numbers (`formatDate`, `formatNumber`), storage (`storage('tenders')`), workspace paths (`slugFromPath`), route templates (`useRouteTemplate`), errors (`isProblemError`, `problemMessage`, `MFEErrorBoundary`). Import public subpaths only. `npm run lint`, `test/unit/sdk/dependency-rules.test.ts` and `test/unit/sdk/no-sdk-duplicates.test.ts` enforce it. If the SDK lacks something, write the ask up as a `.md` for platform-reactcommon rather than building it here.
- **The SDK comes from the shell.** It is a peer dependency (`^<dev version>`) and a dev dependency pinned to **web-shell's version**; never a runtime dependency; never bundled into the remote (`import: false`). The shell deploys first on an SDK upgrade.
- **Container contract:** name `tenders`, expose `./App` from `src/App.tsx`, `remoteEntry.js` defines `var __platform_mfe_tenders` synchronously (`test/integration/remote-entry.test.tsx`). All three platform packages the same version as the shell (`SdkVersionPlugin`). Keep `splitChunks` async-only, the dev server without HMR/live reload, and the standalone environment's `assetPrefix: '/'`. Do not set Rsbuild's `moduleFederation` option. `./App` props stay optional (`userLabel`, `onLogout`).
- **Access by permission, never by role name.** `read:tender`, `update:tender`, `delete:tender` through `UpdateOnly` / `DeleteOnly`, `start:workflows` through `StartWorkflowOnly`, `manage:workflow-runs` through `ManageRunsOnly`, and `manage:tender-access` through `ManageAccessOnly` on the live access grants (`useTenderAccess.tsx`: SDK `Can` and `useReadOnly()`), and `useStepUp()` for bid decisions and every access change (restrict, grant, expiry, revoke). Roles belong to IAM and web-shell's map.
- **Every UI string is a catalogue key**: the chrome in `src/infrastructure/configuration/locales/en.json`, each screen's in `locales/en/<screen>.json` with its screen prefix (`list.`, `intake.`, …). Every key is used (`test/unit/i18n/catalog.test.ts`); no hard-coded text in pages, layouts or components (`test/unit/i18n/tender-text.test.ts`). Stored values (dropdowns, statuses, roles, workflow names) stay the English code; only what is shown is translated, through a literal `t('…')` per code (an unknown code shows as stored; `test/unit/tender/code-labels.test.tsx`). Audit fields (decider, grantor, restrictor, `recordedBy`) are `useActorName()`, never typed text.
- **No raw browser storage, no tokens, no identity headers, no unsafe HTML** (lint). No third-party origins in the standalone page: fonts are self-hosted.
- **Config:** per-environment values come from the SDK runtime config (`/config/runtime.json`, loaded only by the standalone page in `src/app/bootstrap/standalone.ts`; inside web-shell the shell's applies). Never fetch a config of our own. Build once, deploy everywhere: **never compile in an environment-specific value** (`BUILD_VERSION` is the only build-time value). The standalone page loads `runtime.json` before `initializeCore` and takes its `environment` (else `local` in dev, `prod` in a build); logout goes to `auth.signInUrl`, else the page root. The dev and preview servers serve `config/runtime.local.json`.
- **Calendar dates** (`YYYY-MM-DD`) are formatted by passing the string to the SDK's `formatDate` (alpha.6). `calendarDate()` (`src/shared/utilities/dates.ts`) is only for day arithmetic; never `new Date('YYYY-MM-DD')`, which is UTC and is the previous day west of UTC (`dependency-rules.test.ts`). No `console` in `src/`: the SDK logger writes to the console while logging is off.
- **Fixture rows are seeded into SDK storage only when nothing is stored** (`infrastructure/storage/tender-edits.ts`); a seed never writes over an existing value and never calls `Date.now()` during render. `test/setup.ts` calls `resetTenderEdits()` around each DOM test.
- **Images and fonts are imported**, never root-relative (`/image/…`, `url(/…)`): inside web-shell those resolve on the shell's origin. `public/` is only the standalone favicons and `config/runtime.json`.
- **Layout classes are logical** (`ps/pe`, `ms/me`, `start/end`, `border-s/e`, `text-start/end`), never `pl/pr/left/right/text-left`, so RTL works.
- **Popups and dialogs** use `useDismiss` (`src/shared/hooks/useDismiss.ts`: outside press, Escape with focus back on the trigger, menu arrow keys and Home/End); do not hand-roll document listeners. Brand-coloured *text* uses the ink tokens (`text-[color:var(--aura-primary-ink)]`, or `--aura-primary-on-soft` on a soft tint), never `text-aura-primary` (a fill and icon colour); `test/browser` runs axe WCAG 2.1 AA in light and dark.
- **Diagrams:** check a diagram renders (in a sequence diagram a `;` in message text breaks it; use `—`), and edit `docs/architecture/mermaid/*.mmd` and the matching fence in `ARCHITECTURE.md` together (a new one also gets a row in `docs/architecture/README.md`) (and `docs/pipeline/mermaid/*.mmd` with `docs/pipeline/README.md`); `test/unit/docs/diagrams.test.ts` fails when they differ.
- **Changelog:** a PR touching `src/`, `package.json`, the lockfile, the Dockerfile, `nginx/`, `rsbuild.config.ts`, `config/**`, `public/config/**` or `index.html` adds a dated entry under `[Unreleased]` (`changelog-check.yml`).
- **Metrics** go through the SDK's `getServiceMeter` only, defined in `src/infrastructure/telemetry/metrics.ts` (Tier 3 `tender_management_tenders_*`, closed label value sets) and listed in `docs/observability.md` in the same PR; `test/unit/metrics` and `npm run metrics-check` enforce the standard. Never a `platform_*` name or a shared-tier name without a registry PR.
- **Coverage gate** is 95% on all four metrics, and every `src/domain/` file above 95%; do not lower it.
- **Sibling repos are read-only** from here (`../web-shell`, `../mfe-dashboard`, platform-reactcommon, IAM). mfe-dashboard is the reference for layout and tooling; port from it, keeping tender's deliberate differences. Cross-team asks go in a `.md` in `/Users/vijayaragavan/XPertPMS/frontend/` for the user to share.

## Conventions

- Tests mirror mfe-dashboard's layout: `test/unit/<area>/` (`app`, `architecture`, `authz`, `domain`, `application`, `infrastructure`, `tender`, `components`, `hooks`, `theme`, `i18n`, `metrics`, `monitoring`, `sdk`, `docs`, `claude`), `test/integration`, `test/contract` (Workflow and IAM adapters against pinned Swagger; `npm run contracts:check`, `contracts:pin`), `test/e2e`, `test/fixtures`. Use `startPlatform()` from `test/fixtures/platform.ts`; `renderPage()` / `fakeRepository()` from `test/fixtures/workspace-pages.tsx` for one workspace page; `renderAt()` with `withOverrides` from `test/fixtures/list-pages.tsx` to swap one repository method under the whole `App`. Do not mock SDK modules or the fixture module. Details: [`../test/README.md`](../test/README.md).
- Docs in plain, direct English; tables over prose; every claim checkable against the code. Keep README, ARCHITECTURE, the LLD (`docs/lld/mfe-tender-lld.md`, with a revision-history row), CONTRIBUTING, `test/README.md` and this folder in step with the code.
- Dependency updates: combine pending Dependabot PRs into one `chore/` PR and close them pointing to it; never move the platform packages that way; `@playwright/test` moves with the browser job's container digest; `typescript` stays within `typescript-eslint`'s range; scan a new base image as `linux/amd64` (`operations.md` § Dependabot).
- Branches `feat/…`, `fix/…`, `docs/…`, `chore/…`, `test/…`; PRs into `main`, squash-merged. Never merge with `--admin` unless the user says so.
- Commit and push only when asked. SSH may be unavailable in this environment; push over HTTPS with `gh` credentials per command, without changing git config.

## See Also

| File | Contents |
|---|---|
| [`architecture.md`](architecture.md) | Source and test layout, the SDK map, build environments, access |
| [`api-reference.md`](api-reference.md) | `./App` and its props, routes, the `TenderRepository` port, rules, use cases, hooks, test fixtures |
| [`request-flows.md`](request-flows.md) | Embedded mount, standalone bootstrap, read, command, intake, step-up, logout, metrics |
| [`wire-contracts.md`](wire-contracts.md) | Container and share scope, storage keys, runtime config and build args, metrics, nginx paths, headers and CSP |
| [`agents/`](agents/), [`skills/`](skills/) | Reviewers (`invariant-`, `contract-change-`, `docs-consistency-`, `constitution-`, `a11y-reviewer`) and `/ci-triage`, `/release`, `/release-status`, `/image-run`, `/new-workspace-page`, `/sync-from-dashboard` |
| [`operations.md`](operations.md) | Commands, CI jobs, release steps, the image, platform upgrades, these Claude Code settings and hooks |
| [`../docs/lld/mfe-tender-lld.md`](../docs/lld/mfe-tender-lld.md) | Low-level design: runtime contract, SDK usage, domain model and rules, flows, failure handling, build and release, open items (§15) |
| [`../docs/adr/`](../docs/adr/README.md) | Architecture decisions 0001–0007 |
| [`../ARCHITECTURE.md`](../ARCHITECTURE.md) | Diagrams, layer and component rules, routing, storage, cache, observability |
| [`../test/README.md`](../test/README.md) | What each test folder covers, fixtures |
| [`../README.md`](../README.md), [`../CONTRIBUTING.md`](../CONTRIBUTING.md) | Overview, routes, integrating with web-shell; how to extend each layer, the arch-lint component map, guardrails |
| [`../VERSIONING.md`](../VERSIONING.md), [`../CHANGELOG.md`](../CHANGELOG.md) | The runtime contract and releases; changes, known gaps |
| [`../docs/observability.md`](../docs/observability.md) | Metric inventory and rules |
