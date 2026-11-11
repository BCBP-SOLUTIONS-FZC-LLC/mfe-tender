# Architecture diagrams

Mermaid sources for [ARCHITECTURE.md](../../ARCHITECTURE.md). Each diagram in that file is the same text as the `.mmd` file named under it.

| File | Topic | Where it is drawn |
|---|---|---|
| [mermaid/layer-model.mmd](mermaid/layer-model.mmd) | Constitution layers, the composition root, and the SDK | ARCHITECTURE.md § Layer model |
| [mermaid/package-dependencies.mmd](mermaid/package-dependencies.mmd) | TypeScript import direction | ARCHITECTURE.md § Module dependency graph |
| [mermaid/bootstrap-flow.mmd](mermaid/bootstrap-flow.mmd) | Standalone start-up. The shell never runs it | ARCHITECTURE.md § Bootstrap |
| [mermaid/remote-load-flow.mmd](mermaid/remote-load-flow.mmd) | web-shell loads `remoteEntry.js`, the share scope, `./App`, the remote's own router, a page | ARCHITECTURE.md § Remote load flow |
| [mermaid/routing.mmd](mermaid/routing.mmd) | The `useInRouterContext()` branch: the remote's own router (web-shell, standalone) versus a host that shares the router | ARCHITECTURE.md § Routing |
| [mermaid/basename-resolution.mmd](mermaid/basename-resolution.mmd) | `workspaceBasename`: config, `slugFromPath`, the router basename | ARCHITECTURE.md § Workspace basename resolution |
| [mermaid/tender-nav.mmd](mermaid/tender-nav.mmd) | List, intake, overview, workspace, Drafting hand-off | ARCHITECTURE.md § Workspace navigation |
| [mermaid/data-model.mmd](mermaid/data-model.mmd) | `TenderRepository` and the fixture adapter | ARCHITECTURE.md § Data model |
| [mermaid/read-flow.mmd](mermaid/read-flow.mmd) | Hook → `useApi` → query → repository → stored rows or fixtures; load metrics | ARCHITECTURE.md § Read flow |
| [mermaid/write-flow.mmd](mermaid/write-flow.mmd) | Gate → command → `plan*` rule → `savePatch` → storage → subscribers; action metrics | ARCHITECTURE.md § Write flow |
| [mermaid/step-up-flow.mmd](mermaid/step-up-flow.mmd) | Approver actions on a stale login: hold, count, re-authenticate, restore drafts | ARCHITECTURE.md § Step-up flow |
| [mermaid/cache-strategy.mmd](mermaid/cache-strategy.mmd) | nginx cache headers and what the browser keeps | ARCHITECTURE.md § Cache strategy |
| [mermaid/observability-stack.mmd](mermaid/observability-stack.mmd) | Tier 3 metrics and the standalone identity | ARCHITECTURE.md § Observability |
| [mermaid/telemetry-flow.mmd](mermaid/telemetry-flow.mmd) | `TenderTelemetry` port → adapter → `getServiceMeter` → the shell's export; no owner, no points | ARCHITECTURE.md § Telemetry event flow |

Open a `.mmd` file in a Mermaid preview, or paste it into [mermaid.live](https://mermaid.live).

Pipeline diagrams live under [../pipeline/](../pipeline/README.md). They are not part of this remote's runtime architecture.
