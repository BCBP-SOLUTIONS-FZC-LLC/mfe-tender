# Docs

Operator material for `mfe-tender`. Product setup stays in the repository [README](../README.md). Version rules stay in [VERSIONING.md](../VERSIONING.md).

| Area | What it is |
|---|---|
| [lld/mfe-tender-lld.md](lld/mfe-tender-lld.md) | Low-level design: runtime contract, SDK usage, domain rules, flows, failure handling, build and release, open items |
| [architecture/](architecture/README.md) | Mermaid sources embedded in [ARCHITECTURE.md](../ARCHITECTURE.md) |
| [pipeline/](pipeline/README.md) | What `ci.yml` and `release.yml` run, and in which order |
| [runbook-coverage-gate.md](runbook-coverage-gate.md) | A red `validate-test` job |
| [runbook-image-scan.md](runbook-image-scan.md) | Hadolint, digest pin, Trivy, or the smoke job |
| [runbook-release.md](runbook-release.md) | A tag that does not publish |
| [observability.md](observability.md) | Metric inventory, label vocabulary, CI metrics gate and its runbook |

This remote has no Helm chart or schema registry. Its metrics are Tier 3 only and are listed in [observability.md](observability.md). Shared metric names live in platform-gincommon's registry.
