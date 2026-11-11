# Runbook: a tag that did not publish

`release.yml` runs on tags `vX.Y.Z` and `vX.Y.Z-*`, and on `workflow_dispatch` with a tag input.

## Tag does not match HEAD

`verify-release-tag.sh` fails unless `RELEASE_TAG` equals `git describe --tags --exact-match`. The tag has to point at the commit the workflow checked out. A lightweight retag of an older commit, or a dispatch input that is not the current HEAD tag, fails here.

## Changelog section missing or empty

`extract-release-notes.sh` prints the body under `## [X.Y.Z]` until the next `## [` heading. An empty body fails the build job. Add the section, including the date (`## [X.Y.Z] - YYYY-MM-DD`), on the tagged commit. `[Unreleased]` alone is not enough once you are tagging.

## Standalone logout or environment is wrong after a deploy

Nothing environment-specific is in the image. The standalone page takes its `environment` and `auth.signInUrl` from the `/config/runtime.json` the deployment mounts; without one it runs as `prod` and logout reloads the page root. Fix the mounted file, not the build. `SMOKE_MODE=live` with `ENVIRONMENT` set fails a deployment whose file names another environment.

## Image tag looks wrong

The Git tag keeps the `v`. `docker/metadata-action` `{{version}}` strips it. `v1.2.3` publishes `1.2.3`, `1.2`, `1`, and `latest`. A pre-release `v1.2.3-rc.1` publishes `1.2.3-rc.1` only.

## Publish did not create the GitHub Release

`publish` waits for the docker job. A Trivy failure, a Cosign failure, or an empty changelog section stops it. The release asset name is `mfe-tender_<tag>_dist.tar.gz`. There is no cluster deploy after publish.

Cosign identity for tags:

```text
^https://github\.com/<owner>/<repo>/.github/workflows/.*@refs/tags/.*$
```

OIDC issuer: `https://token.actions.githubusercontent.com`.
