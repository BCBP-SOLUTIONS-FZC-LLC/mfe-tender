# Commercial and mfe-tender: what the Commercial spec asks of this remote (and what it owes us)

Date: 2026-12-14. Source: *Commercial Product and Screen Specification — Web App* v0.2 (13 Dec 2026) and the Billing, Entitlements and Usage & Metering Swagger. Commercial is its own remote (`mfe-billing`, `ownerDomain: commercial`); mfe-tender builds none of its screens. Everything below is an **ask or a rule**, not code: the routes and the shared prompt it depends on do not exist yet.

## How the spec touches this remote

| Commercial spec | What it means for mfe-tender | Status |
|---|---|---|
| Entitlements limit `tender_limit` ("Concurrent active tenders", enforced **by Tender at workflow assignment**, §2 limits table) | Starting a Stage's workflow (LLD §6.5, §7.10) and "Assign workflow" on the overview can be refused for the plan's limit. The refusal is the Tender Service's, not ours | Proposed |
| `409 tender_limit_reached` (`gincommon.ErrorResponse`, **proposed**, §9.4) → "Your plan allows {limit} active tenders" → F1a | Shown through the **shared UpgradePrompt** (§7.13, WS-COM-12): owner and admin get a link to `/t/<slug>/billing`; others "Ask your workspace admin" | Proposed; no SDK prompt yet |
| UpgradePrompt is an **SDK** component, "recognises every limit code in both error formats" | mfe-tender must not draw its own (CLAUDE.md: never reimplement the SDK). `frontend-sdk` `1.0.0-alpha.11` has no UpgradePrompt | Ask to platform-reactcommon |
| `DENY_TENANT_READ_ONLY` (403, gateway) | Not an upgrade: the read-only notice. mfe-tender already hides or disables writes through `useReadOnly()` and `UpdateOnly`/`DeleteOnly`; the owner's Reactivate lives in billing, not here | Already aligned |
| COM-FE-Q6: billing's F1 needs **concurrent active tenders used** against `tender_limit` | Needs a Tender count route. Today mfe-tender has no tenders API at all (LLD §15 item 1) | Ask to Tender Service |
| Banners (trial, past due, read-only, seats full, quota) and the Plan & Billing nav entry are **shell** surfaces | Nothing to draw here. Inside web-shell this remote draws no banner or frame (LLD §15 item 17) | Aligned |
| Billing deep links: `/t/<slug>/billing`, `/billing/seats?buy=`, `/billing/add-ons`; return URLs forwarded by the shell (COM-FE-Q3) | A link to billing from this remote goes through `navigate('billing', '<basePath>/billing')`, never an anchor or this remote's router (as the dashboard and designer links do) | Rule |
| Plan gating of features: `feature_flags` from P-35 (membership test only), `model_tier`, `custom_branding` | mfe-tender gates nothing on plan today. A plan-gated Tender feature would read the SDK's flags (`useFeatureFlag`), never a plan name | Rule |
| COM-UX-12 "Read-only means read-only, except paying" | Same as above; this remote has no payment action | Aligned |

## Asks

1. **Tender Service:** (a) confirm `409 tender_limit_reached` for `POST /api/v1/tenders/:id/workflows` and for assigning a workflow, in the `gincommon.ErrorResponse` shape with the limit and the current count in the body, so the prompt can say "{limit} active tenders"; (b) a read-only count of the tenant's concurrent active tenders for billing's F1 (COM-FE-Q6), for example `GET /api/v1/tenders:count?status=active` or a `total` on the list. Define "active" (the limit counts tenders with a live workflow? every non-closed tender?) so billing and Tender agree.
2. **platform-reactcommon (SDK):** the shared `UpgradePrompt` of Commercial §7.13, reading both the RFC 9457 and the `gincommon.ErrorResponse` formats, so mfe-tender can pass the start refusal to it. Until it exists, a `tender_limit_reached` shows the generic problem message (`problemMessage`).
3. **web-shell / mfe-billing:** the billing remote's route names (`billing`, `/t/<slug>/billing`) are what `navigate('billing', …)` will use; confirm the app id once the manifest entry exists (COM-FE-Q1).

## What changes in mfe-tender when those land

- `StartPreviewPanel`'s start (and the overview's Assign workflow, once real) catch the refusal and hand the error to the SDK prompt; nothing else in the screens changes.
- No new permission: the prompt's links are shown by the prompt, which knows the role.
- `docs/lld/mfe-tender-lld.md` §11 and §15 items 26–28 track the three asks.
