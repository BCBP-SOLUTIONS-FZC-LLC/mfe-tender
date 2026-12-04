# Architecture decisions

Decisions for aligning `mfe-tender` with Frontend Architecture Constitution v1.0.

| ADR | Title |
|---|---|
| [0001](0001-constitution-and-platform-sdk.md) | Constitution v1.0 is the target, and the platform SDK stays |
| [0002](0002-server-and-client-state.md) | Server and client state stay on the platform SDK |
| [0003](0003-localization-and-components.md) | Localization and components |
| [0004](0004-incremental-structure-migration.md) | Move the tree only after the ports exist |
| [0005](0005-complete-tree-and-inject-adapters.md) | Finish the constitution tree and inject adapters into presentation |
| [0006](0006-observability-telemetry-provider.md) | The constitution's TelemetryProvider is the shell's bootstrap, not a second provider here |
| [0007](0007-tanstack-query-for-workflow-reads.md) | TanStack Query for the Workflow and identity reads (amends 0002) |
