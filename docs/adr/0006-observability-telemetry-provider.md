# ADR 0006: The constitution's TelemetryProvider is the shell's bootstrap, not a second provider here

## Status

Accepted

## Context

The constitution requires every MFE to include OpenTelemetry, correlation IDs, structured logging, error boundaries and distributed tracing, with a `TelemetryProvider` "wrapped at application bootstrap". In the platform SDK (`@bcbp-solutions-fzc-llc/frontend-sdk` `1.0.0-alpha.5`), the parts that start telemetry are documented as **shell only**:

- `/tracing` `initializeTracing`: "Shell only: starts tracing." A second call is a no-op.
- `/react` `PlatformProvider`: "Shell only: provides the signed-in user, workspace, session context, locale…"
- `/react` `installGlobalErrorHandlers`: "Shell only: window error, unhandledrejection and securitypolicyviolation handlers."

The shell starts these once for every remote it loads, and exports to `/otel`. The constitution also lists "Shared providers" as a shell responsibility.

## Decision

This remote does not add its own `TelemetryProvider`, and does not call `initializeTracing`. Each constitution requirement is met as follows:

| Constitution requirement | Where it is met |
|---|---|
| `TelemetryProvider` at bootstrap | The shell's bootstrap (`initializeTracing`, `PlatformProvider`, `installGlobalErrorHandlers`). Inside the shell, this remote renders under it |
| OpenTelemetry, distributed tracing | The SDK tracer the shell started. Pages call `useRouteTemplate('/t/:slug/tenders/…')`, so spans group by route template. `/http` injects `traceparent` for the page's own origin and allow-listed origins only, once a tenders API exists |
| Correlation IDs | SDK `/core` (page identity and correlation ids) and `/http`. Nothing in this remote creates its own |
| Structured logging | SDK `getLogger({ mfe: 'tenders' })` in `useTenderData`, the metrics adapter and the standalone start-up. No `console` call in `src/`: since SDK 1.0.0-alpha.6 the logger writes `warn` and `error` to the console while logging is off, so the standalone page's warning needs no copy of its own |
| Error boundaries | `MFEErrorBoundary mfe="tenders"` around `App` in the standalone bootstrap, and around the page outlet in `AppShellLayout` (reset on navigation). Inside the shell, the shell's `RemoteBoundary` wraps the expose |
| Service metrics | Tier 3 counters through the `TenderTelemetry` port (`domain/events/tender-events.ts`), implemented in `infrastructure/telemetry/metrics.ts`, and given to pages by `TenderServicesProvider` (ADR 0005) |

The standalone page has no shell and no collector. It keeps the error boundary and its start-up warning, and exports no traces. That is the SDK's design, not a gap in this remote.

## Consequences

- A remote that started tracing itself would get a no-op at best, and a second exporter at worst. Not adding one keeps one trace pipeline per page.
- If the platform publishes a `TelemetryProvider` for remotes (for example in a `platform-observability-sdk`), the place to mount it is `app/routes/index.tsx`, next to `TenderServicesProvider`, and this ADR is replaced.
- The Architecture Review's observability item is answered by this table and by [docs/observability.md](../observability.md).
