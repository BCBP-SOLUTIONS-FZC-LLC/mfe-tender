# ADR 0001: Constitution v1.0 is the target, and the platform SDK stays

## Status

Accepted

## Context

Frontend Architecture Constitution v1.0 requires Clean Architecture, DDD, a fixed `src/` tree, TanStack Query, Zustand, i18next, and `platform-design-system`. This remote (`tenders`) already shares `@bcbp-solutions-fzc-llc/frontend-sdk` with web-shell for auth, i18n, storage, logging, metrics, and `useApi`. The constitution also allows an approved platform localization framework and platform-owned SDKs.

## Decision

Constitution v1.0 is the target architecture for this remote. The platform SDK remains the implementation of authentication, localization, runtime configuration, telemetry, and workspace storage. Named libraries in the constitution are not added while the SDK already covers that concern. See ADR 0002 and ADR 0003.

The remote continues to own only tender UI and tender rules. It does not take on IAM, workflow, contract, procurement, or supplier rules.

## Consequences

Compliance work extracts use cases, domain rules, and a repository port. It does not replace the SDK. A folder rename on its own is not treated as compliance. See ADR 0004.
