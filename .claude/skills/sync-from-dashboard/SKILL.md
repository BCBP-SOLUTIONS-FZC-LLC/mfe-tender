---
name: sync-from-dashboard
description: Port one area of tooling, tests or docs from ../mfe-dashboard into mfe-tender, keeping tender's documented differences. Use when asked to "refer mfe-dashboard and do the same here".
disable-model-invocation: true
argument-hint: <area — tests | arch-lint | ci | coverage | docs | claude | a path in mfe-dashboard>
---

# Sync an area from mfe-dashboard

mfe-dashboard (`/Users/vijayaragavan/XPertPMS/frontend/mfe-dashboard`) is the reference remote for layout and tooling. It is **read-only** from here. Port what tender lacks; never copy a dashboard rule that is false for tender.

Area requested: `$ARGUMENTS`

## Tender's deliberate differences (keep these; do not "fix" them)

| Topic | mfe-dashboard | mfe-tender |
|---|---|---|
| Remote / container | `dashboard`, `__platform_mfe_dashboard`, port 5002 | `tenders`, `__platform_mfe_tenders`, port 5003 |
| Expose | `src/app/App.tsx` | `src/App.tsx` re-exporting `src/app/routes/index.tsx` |
| Injection | `useDependencies()` / `app/providers/dependencies.ts` | `TenderServicesProvider` / `app/providers/composition.ts` |
| Arch-lint | 6 layers | 13 components with per-component packages, plus the dashboard's named rules |
| Catalogue | one `en.json` | `en.json` + `en/<screen>.json`, each key prefixed by its screen |
| Scripts | `test:unit`, `test:browser` | `test-unit`, `test-integration`, `test-e2e`, `test-browser`, `test-smoke` |
| Browser suite | Chromium + axe | Chromium, Firefox, WebKit under the document policy |
| Metrics | `portal_dashboard_*`, `docs/observability/metrics.md` | `tender_management_tenders_*`, `docs/observability.md` |
| Popups | `useDismiss` / `useFocusTrap` | outside-press only (Known gap) |
| Coverage gate | 95%, domain > 90% | 95%, domain > 95% |

## Steps

1. **Inventory both sides.** List the dashboard files for the area (`find`, `ls`) and the tender counterparts. Read the dashboard files in full.
2. **Diff, then decide.** Produce a short table: what the dashboard has, what tender has, and for each gap one of *port*, *adapt* (port with a tender difference above), or *skip* (with the reason). Tell the user the table before large changes.
3. **Port.** Match tender's existing names and paths. Re-derive every number, path and claim from tender's code; never paste a dashboard fact unchecked.
4. **Prove it.** Run what the area touches, all green before you finish:
   - `npm run test:ci` (suite + coverage gate)
   - `npx tsc -p tsconfig.test.json`
   - `npx eslint .`
   - `npm run arch-lint`
   - a new rule or check must also be proven to *fire* (a probe in a temp copy, as `test/unit/architecture/arch-lint.test.ts` does), not only to pass.
5. **Docs.** Update every place that describes the area: README, CONTRIBUTING, ARCHITECTURE, `test/README.md`, `.claude/*.md`. Do not rewrite past CHANGELOG entries or ADRs; add a dated `[Unreleased]` entry instead, and a Known gaps line for anything the dashboard has that tender still lacks.
6. **Report** what was ported, adapted and skipped, the check results, and any decision left to the user. Do not commit.
