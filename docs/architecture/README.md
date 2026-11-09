# Architecture diagrams

Mermaid sources for [ARCHITECTURE.md](../../ARCHITECTURE.md). Each diagram in that file is the same text as the `.mmd` file named under it.

| File | Topic | Where it is drawn |
|---|---|---|
| [mermaid/layer-model.mmd](mermaid/layer-model.mmd) | Constitution layers, the composition root, and the SDK | ARCHITECTURE.md § Layer model |
| [mermaid/package-dependencies.mmd](mermaid/package-dependencies.mmd) | TypeScript import direction | ARCHITECTURE.md § Module dependency graph |
| [mermaid/bootstrap-flow.mmd](mermaid/bootstrap-flow.mmd) | Standalone start-up. The shell never runs it | ARCHITECTURE.md § Bootstrap |
| [mermaid/routing.mmd](mermaid/routing.mmd) | Embedded routes versus the standalone router | ARCHITECTURE.md § Routing |
| [mermaid/tender-nav.mmd](mermaid/tender-nav.mmd) | List, intake, overview, workspace, Drafting hand-off | ARCHITECTURE.md § Workspace navigation |
| [mermaid/data-model.mmd](mermaid/data-model.mmd) | `TenderRepository` and the fixture adapter | ARCHITECTURE.md § Data model |
| [mermaid/cache-strategy.mmd](mermaid/cache-strategy.mmd) | nginx cache headers and what the browser keeps | ARCHITECTURE.md § Cache strategy |
| [mermaid/observability-stack.mmd](mermaid/observability-stack.mmd) | Tier 3 counters and the standalone identity | ARCHITECTURE.md § Observability |

Open a `.mmd` file in a Mermaid preview, or paste it into [mermaid.live](https://mermaid.live).

Pipeline diagrams live under [../pipeline/](../pipeline/README.md). They are not part of this remote's runtime architecture.
