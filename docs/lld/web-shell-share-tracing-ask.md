# Ask for web-shell: share the SDK's `/tracing` subpath with remotes

From: mfe-tender. To: web-shell (and platform-reactcommon). Date: 2026-12-21. Status: **open**.

## What we want

web-shell adds `@bcbp-solutions-fzc-llc/frontend-sdk/tracing` to the shared modules it provides, as a singleton at the SDK version it ships, next to `/logging` and `/metrics`.

## Why

mfe-tender wants one span per call it makes to LLM Retrieval & Generation (`tenders.llm.<operation>`, through the SDK's `withSpan`), so that the SDK HTTP client's request span has the user action as its parent and a trace shows the screen action, the call and R&G's side as one. Today the remote imports no `/tracing`: the shell does not share it, and a remote that imports it fails to mount (`Shared module @bcbp-solutions-fzc-llc/frontend-sdk/tracing doesn't exist in shared scope default`, from `test/integration/remote-entry.test.tsx`).

What a remote has without it: the HTTP client still opens a request span and injects `traceparent` for its own origin, and the remote's log line for a failed call carries the response's trace id. What it lacks is a span for the user action around it.

## Impact if refused

None on correctness. Traces start at the HTTP request instead of the click.

## When it ships

mfe-tender then wraps `observeLlm`'s calls in `withSpan` (the code is a few lines, removed in `observed-llm.ts` on 2026-12-21), lists `/tracing` in `rsbuild.config.ts`'s consumed shares, and raises its peer range to the shell version that shares it. `test/unit/sdk/telemetry-through-sdk.test.ts` then allows `withSpan` in `observed-llm.ts` only.
