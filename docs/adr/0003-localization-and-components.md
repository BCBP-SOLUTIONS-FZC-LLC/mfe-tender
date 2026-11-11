# ADR 0003: Localization and components

## Status

Accepted. Since [ADR 0005](0005-complete-tree-and-inject-adapters.md) the controls are in `src/presentation/components/ui.tsx` and `src/i18n.ts` no longer exists; the decision is unchanged.

## Context

The constitution requires i18next, or an approved platform localization framework, and requires UI controls to come from `platform-design-system`. This remote's user-facing strings live in the SDK message catalog (`src/infrastructure/configuration/locales`), registered by `src/infrastructure/configuration/messages.ts`. Controls live in `src/presentation/components/ui.tsx` with Tailwind and daisyUI. `platform-design-system` is not a dependency of this repo.

## Decision

Keep the SDK catalog. Do not add i18next. Keep `ui.tsx` until `platform-design-system` is published and an architecture review adopts it. New screens still take their copy from the catalog. New controls go in the shared UI module, not a second button library.

## Consequences

Hard-coded JSX text remains a defect. A local design system remains a recorded gap, not a license to grow more one-off kits.
