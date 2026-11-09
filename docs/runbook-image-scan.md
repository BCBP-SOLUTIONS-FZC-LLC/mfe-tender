# Runbook: image scan and smoke

These jobs get called the image check. They fail for different reasons.

| Symptom | Job | What it actually checks |
|---|---|---|
| Hadolint finding | `build-image` | Dockerfile lint. `USER nginx` is DL3066 here; the file uses uid `101` |
| `FROM` is not digest-pinned | `validate-quality` | Every `FROM` matches `image:tag@sha256:?`. The pre-commit hook checks the same pattern |
| Trivy table failed | `trivy` in `ci.yml` | Unfixed **CRITICAL**, **HIGH**, or **UNKNOWN**. `exit-code` is 1 on that scan. The SARIF upload uses `exit-code` 0 |
| Trivy failed on a tag | `docker` in `release.yml` | **CRITICAL** and **HIGH** only. `UNKNOWN` is not in the release scan |
| Smoke failed | `smoke` | Image over 200 MB, `/healthz` missing `ok` within 30s, `/` not 200 or missing `id="app"`, `/remoteEntry.js` not 200 or missing `__platform_mfe_tenders`, a `.map` file in the image, or `test/smoke/deployment.test.ts` failing (SPA fallback, script path, manifest integrity, runtime config, document headers) |
| `npm audit` failed | `validate-quality` | `npm audit --omit=dev --audit-level=high`. Dev-only advisories (including `undici` via the federation plugin) do not fail this job |

Allowlist entries belong in [`.trivyignore`](../.trivyignore) with a reason and an expiry, not in a workflow `exit-code: 0` change.

## Reproduce the smoke script

```bash
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender-ci-test .
IMAGE=mfe-tender-ci-test bash .github/scripts/smoke-tests.sh
```

The script needs `npm ci` first: `test/smoke` validates `/config/runtime.json` with the SDK. The container listens on 8080. The script publishes `127.0.0.1:18080`. A new URL the image must serve belongs in `nginx/` and in `test/smoke/deployment.test.ts`. `smoke-tests.sh` stays the startup gate (size, `/healthz`, the container global, no source maps).
