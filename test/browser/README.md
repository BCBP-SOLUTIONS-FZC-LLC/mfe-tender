# Real-browser suite

The production standalone build (`dist/`) in **Chromium, Firefox and WebKit**. Modelled on web-shell `test/browser`. This remote does not sign a user in, so there is no fake identity provider: `rsbuild preview` serves `dist/`.

```bash
npm run build
npm run test-browser                      # all three engines
npm run test-browser -- --project=chromium
```

| Case | Locks |
|---|---|
| Tender list | "All tenders", fixture `T-482`, and the signed-out banner |
| Intake reload | `/tenders/intake` renders, and its scripts are root-absolute (a nested reload must not ask for `/tenders/assets/…`) |
| Unknown path | `/not-a-page` returns to `/tenders` |

The shell's dashboard-contract job still loads this remote inside web-shell. That suite stays in the host.
