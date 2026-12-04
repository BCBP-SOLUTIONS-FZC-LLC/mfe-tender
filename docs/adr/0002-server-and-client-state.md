# ADR 0002: Server and client state stay on the platform SDK

## Status

Accepted. Amended by [0007](0007-tanstack-query-for-workflow-reads.md) (2026-12-01): TanStack Query is allowed for the Workflow and identity reads; everything else here still holds.

## Context

The constitution makes TanStack Query mandatory for server state and Zustand mandatory for client state. This remote loads fixtures through SDK `useApi` and keeps signed-in edits in SDK storage (`tender.lists`, `tender.patches`). Form drafts use `useDraft`, which writes session storage only before an SDK redirect. There is no tenders API.

## Decision

Do not add TanStack Query or Zustand in this repository until a tenders API exists and an architecture review chooses to replace `useApi`. Until then:

- Server reads go through a `TenderRepository` port. The fixture adapter is what `useApi` calls.
- Client edits go through that same port. The storage adapter is the current workspace store.
- Pages do not import the fixture module or call storage directly once phase 2 of the migration lands.

## Consequences

The constitution's named state libraries remain open gaps, recorded as accepted deviations. Introducing them now would put a second cache next to the SDK.
