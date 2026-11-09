# Tests outside `src/tests`

Vitest unit and end-to-end tests live in `src/tests` (the constitution tree). This directory holds the metrics-check unit test and the two suites that need a built `dist/` or a running image, in the same places as web-shell's `test/unit`, `test/smoke` and `test/browser`.

| Here | What it locks | Shell equivalent that stays in web-shell |
|---|---|---|
| [unit/metrics-check.test.ts](unit/metrics-check.test.ts) | `.github/scripts/metrics-check.mjs` against the SDK | `test/unit/metrics-check.test.ts` |
| [unit/no-sdk-duplicates.test.ts](unit/no-sdk-duplicates.test.ts) | No module-level name copies an SDK export, and tests do not hand-build problem bodies | `test/unit/no-sdk-duplicates.test.ts` |
| [unit/tender-text.test.ts](unit/tender-text.test.ts) | Pages, layouts and components have no hard-coded user-facing text | `test/unit/shell-text.test.ts` (the shell namespace and its catalogue stay there) |
| [smoke/](smoke/README.md) | nginx: the document, `remoteEntry.js`, manifest integrity, runtime config, document headers | The shell's document, `/version.json`, `/remotes/manifest.json` |
| [browser/](browser/README.md) | The standalone production build in Chromium, Firefox and WebKit, under the document policy | Sign-in, the fake identity provider, Trusted Types, and the host contract that mounts this remote |

`npm test` runs `test/unit`. It does not run smoke or browser. `npm run test-smoke` needs `SMOKE_BASE_URL`. `npm run test-browser` needs `npm run build` first.
