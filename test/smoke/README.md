# Smoke tests

The remote as a browser meets it, modelled on web-shell `test/smoke`:

- the standalone document (no inline script, root-absolute scripts, the SPA rule: routes get `index.html`, while dotfiles, `/api`, `/otel`, `/csp-report`, `/config`, `/remotes` and missing static files are 404);
- `remoteEntry.js` defines `__platform_mfe_tenders`, revalidates, allows a cross-origin load, and matches `remote-manifest-entry.json`;
- `/config/runtime.json` validated by the SDK;
- in image mode, the document security headers, `/healthz`, gzip, and exact 404s for a missing hashed file.

GET only. The suite is not part of `npm test`.

**Against the image** (what CI's `smoke` job runs through `.github/scripts/smoke-tests.sh`):

```sh
docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender:local .
docker run -d --rm -p 127.0.0.1:18080:8080 mfe-tender:local
SMOKE_BASE_URL=http://127.0.0.1:18080 npm run test-smoke
```

This mode also checks what only nginx decides: exact 404s, `/healthz`, gzip on `remoteEntry.js`, and the document headers on `/` and `/tenders`. The image's `runtime.json` names no `environment`.

**Against a deployment:**

```sh
SMOKE_BASE_URL=https://tenders.example.bcbpsolutions.com ENVIRONMENT=dev npm run test-smoke
```

A non-localhost URL selects `SMOKE_MODE=live`; set `SMOKE_MODE` to override. `ENVIRONMENT` is the environment the SDK validates the runtime config for (default `prod` for the image, `dev` live). **In live mode it is also the deploy check:** set it to the environment being deployed, and the suite fails unless that deployment's `runtime.json` names exactly that `environment`. The image ships none, so each deployment writes its own. Document-header assertions stay in image mode, because a deployment may put those headers on a proxy. The page itself still has to be the SPA.
