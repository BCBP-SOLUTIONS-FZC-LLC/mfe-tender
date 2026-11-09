# Smoke tests

The remote as nginx serves it, modelled on web-shell `test/smoke`:

- the standalone document (no inline script, the SPA rule, root-absolute scripts);
- `remoteEntry.js` defines `__platform_mfe_tenders`, revalidates, and allows the shell's cross-origin load;
- `remote-manifest-entry.json` integrity matches the served entry;
- `/config/runtime.json` validated by the SDK;
- document security headers and `/healthz`.

GET only. The suite is not part of `npm test`.

**Against the image** (what CI's `smoke` job runs through `.github/scripts/smoke-tests.sh`):

```sh
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender:local .
docker run -d --rm -p 127.0.0.1:18080:8080 mfe-tender:local
SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke
```

**Against a deployment:**

```sh
SMOKE_BASE_URL=https://tenders.example.bcbpsolutions.com ENVIRONMENT=dev npm run test-smoke
```

A non-localhost URL selects `SMOKE_MODE=live`; set `SMOKE_MODE` to override. `ENVIRONMENT` is the environment the SDK validates the runtime config for (default `prod` for the image, `dev` live). In live mode the suite fails unless that deployment's `runtime.json` names exactly that `environment`. The image ships none, so each deployment writes its own.
