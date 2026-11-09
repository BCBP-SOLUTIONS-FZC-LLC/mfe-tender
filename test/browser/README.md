# Real-browser suite

The production standalone build (`dist/`) in **Chromium, Firefox and WebKit** under the **document response headers**, the checks happy-dom cannot make. Modelled on web-shell `test/browser`.

```bash
npm run build
npm run test-browser                      # all three engines
npm run test-browser -- --project=chromium
npx playwright install chromium firefox webkit   # once, if the browsers are missing
```

## What runs

`global-setup.ts` starts one HTTP server on `127.0.0.1` (`server.ts`). HTTP is enough: `nginx/document-headers.conf` has no `upgrade-insecure-requests`.

| Server | Serves |
|---|---|
| App | `dist/` with the document policy read from `nginx/document-headers.conf`, the nginx SPA rule (`/tenders` and unknown paths are `index.html`), immutable `/assets/` and hashed chunks, `remoteEntry.js` (`no-cache`, CORS), `/config/runtime.json` (`no-cache`), and `404` for `*.map` |

There is no second origin and no fake identity provider. Standalone is anonymous. The shell's contract, this remote mounted inside web-shell, stays in web-shell.

## Cases (`tenders.spec.ts`)

| Case | Locks |
|---|---|
| Tender list | Document `Content-Security-Policy` (`default-src 'self'`) and `X-Frame-Options: DENY`; "All tenders"; fixture `T-482`; the signed-out banner; fonts from `/assets/`; no third-party request; no CSP console report |
| Intake reload | `/tenders/intake` renders, and its scripts are root-absolute (a nested reload must not ask for `/tenders/assets/…`) |
| Unknown path | `/not-a-page` returns to `/tenders` |

Tests run one at a time (`workers: 1`).

This server copies the headers. It is not the image: gzip, the deleted source maps, and `/healthz` inside the container are `test/smoke`.
