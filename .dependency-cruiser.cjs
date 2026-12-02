// Architecture lint: this remote's component map and the dependencies each component may have.
// The counterpart of web-shell's .dependency-cruiser.cjs and the IAM services' .go-arch-lint.yml
// (components → `in`, deps → `mayDependOn`), enforced by dependency-cruiser in "allowed" mode:
// any dependency not declared below fails `npm run arch-lint`, including a file in no component.
//
// The layers are the Frontend Architecture Constitution's: presentation → application → domain;
// infrastructure implements domain contracts; app/ is the composition root. eslint.config.js
// repeats the domain, application and infrastructure rules for editor feedback and adds the
// browser globals a dependency graph cannot see.
//
// Presentation takes the repository and telemetry from TenderServicesProvider (presentation/features/
// tender/services.tsx), which app/routes/index.tsx mounts with app/providers/composition.ts's adapters. No presentation
// file imports app/ or infrastructure/. Tests are not part of the runtime architecture.

/** The platform SDK's subpaths, as resolved in node_modules. */
const sdk = (...subpaths) => `^node_modules/@bcbp-solutions-fzc-llc/frontend-sdk/dist/(${subpaths.join('|')})/`
const ANY_SDK = '^node_modules/@bcbp-solutions-fzc-llc/frontend-sdk/'
const REACT = '^node_modules/(react|react-dom)/'
// TanStack Query: only presentation and app import it (ADR 0007).
const TANSTACK = '^node_modules/@tanstack/'
// The read-only BPMN viewer (the Stages progress graph), a lazy chunk (LLD §15 item 24).
const BPMN = '^node_modules/bpmn-js/'
const ROUTER = '^node_modules/react-router(-dom)?/'

/** Where each component lives: a directory, or one file. */
const components = {
  // Entities, rules, events and the repository/telemetry ports. No framework, no browser.
  domain: { in: ['src/domain/'] },
  // Use cases. Their repository is injected.
  application: { in: ['src/application/'] },
  // Fixture adapter and its samples, workspace storage, the message catalog, and the metric contract.
  infrastructure: { in: ['src/infrastructure/'] },
  // Constants and pure helpers any layer may use.
  'shared-kernel': { in: ['src/shared/constants/', 'src/shared/utilities/'] },
  // Domain-free React hooks and the theme.
  shared: { in: ['src/shared/hooks/', 'src/shared/ui/'] },
  // UI that stays here until platform-design-system exists.
  components: { in: ['src/presentation/components/'] },
  // Tender hooks and the services context pages read the ports from.
  features: { in: ['src/presentation/features/'] },
  pages: { in: ['src/presentation/pages/'] },
  layouts: { in: ['src/app/layouts/'] },
  routes: { in: ['src/app/routes/'] },
  composition: { in: ['src/app/providers/'] },
  bootstrap: { in: ['src/app/bootstrap/'] },
  // Federation expose. The shell loads this file; it only re-exports the routes.
  entry: { in: ['src/App.tsx'] },
}

/**
 * What each component may depend on. A component may always use its own files.
 * - mayDependOn: other components (values and types).
 * - typeOnlyDependOn: components it may import types from, never values.
 * - vendors: packages it may import (resolved paths); anyVendorDeps: any package.
 * - typeOnlyVendors: packages it may import types from, never values.
 */
const deps = {
  domain: { typeOnlyVendors: [ANY_SDK] },
  // The SDK's error classes (/problem) are values a use case may test for (instanceof).
  application: { mayDependOn: ['domain'], vendors: [sdk('problem')], typeOnlyVendors: [ANY_SDK] },
  // No React: presentation subscribes to storage through the repository port.
  infrastructure: { mayDependOn: ['domain', 'shared-kernel'], vendors: [ANY_SDK] },
  'shared-kernel': {},
  shared: { mayDependOn: ['shared-kernel'], vendors: [REACT, ROUTER, sdk('react', 'storage'), '^node_modules/daisyui/'] },
  components: {
    mayDependOn: ['shared', 'shared-kernel'],
    typeOnlyDependOn: ['domain'],
    vendors: [REACT, BPMN, sdk('i18n', 'problem', 'react')],
  },
  features: {
    mayDependOn: ['application', 'shared-kernel'],
    typeOnlyDependOn: ['domain'],
    vendors: [REACT, ROUTER, TANSTACK, sdk('logging', 'problem', 'react')],
  },
  pages: {
    mayDependOn: ['application', 'components', 'features', 'shared', 'shared-kernel'],
    typeOnlyDependOn: ['domain', 'layouts'],
    vendors: [REACT, ROUTER, sdk('react', 'i18n', 'nav')],
  },
  layouts: {
    mayDependOn: ['components', 'features', 'shared', 'shared-kernel'],
    typeOnlyDependOn: ['domain'],
    vendors: [REACT, ROUTER, sdk('config', 'i18n', 'nav', 'react')],
  },
  // The one place presentation meets the adapters: TenderServicesProvider gets composition's services.
  // The catalog is imported for its side effect (registering the namespace).
  routes: {
    mayDependOn: ['layouts', 'pages', 'features', 'composition', 'infrastructure', 'application'],
    vendors: [REACT, ROUTER, TANSTACK, sdk('auth', 'config', 'react')],
  },
  // The SDK's HTTP client is made here (lazily) and handed to the API adapters.
  composition: { mayDependOn: ['infrastructure', 'shared-kernel'], typeOnlyDependOn: ['domain'], vendors: [sdk('http')] },
  // Standalone bootstrap wires React, the fonts and the SDK. The remote entry is empty.
  bootstrap: { mayDependOn: ['entry', 'shared', 'shared-kernel'], anyVendorDeps: true },
  entry: { mayDependOn: ['routes'] },
}

// ---- generated rules -------------------------------------------------------------------------

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A path regex for a component's files. */
const pathOf = (name) =>
  `^(${components[name].in.map((p) => (p.endsWith('/') ? `${escape(p)}` : `${escape(p)}$`)).join('|')})`

for (const name of Object.keys(deps)) if (!components[name]) throw new Error(`arch-lint: deps names unknown component "${name}"`)
for (const name of Object.keys(components)) if (!deps[name]) throw new Error(`arch-lint: component "${name}" has no deps entry`)

const allowed = Object.entries(deps).flatMap(([name, d]) => {
  const from = { path: pathOf(name) }
  return [
    { from, to: { path: pathOf(name) } },
    ...(d.mayDependOn ?? []).map((target) => {
      if (!components[target]) throw new Error(`arch-lint: ${name} may depend on unknown component "${target}"`)
      return { from, to: { path: pathOf(target) } }
    }),
    ...(d.typeOnlyDependOn ?? []).map((target) => {
      if (!components[target]) throw new Error(`arch-lint: ${name} may depend on unknown component "${target}"`)
      return { from, to: { path: pathOf(target), dependencyTypes: ['type-only'] } }
    }),
    ...(d.anyVendorDeps ? [{ from, to: { path: '^node_modules/' } }] : []),
    ...(d.vendors ?? []).map((path) => ({ from, to: { path } })),
    ...(d.typeOnlyVendors ?? []).map((path) => ({ from, to: { path, dependencyTypes: ['type-only'] } })),
  ]
})

// Styles and images are not a component. The design-system package replaces src/presentation/components when it exists.
allowed.push(
  { from: { path: '^src/' }, to: { path: '\\.(css|png|jpe?g|gif|svg|webp|avif)$' } },
  { from: { path: '^src/' }, to: { path: '^src/env\\.d\\.ts$' } },
)

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  allowed,
  allowedSeverity: 'error',
  // Named rules, as mfe-dashboard's: the allow-list above already refuses most of these, but a named
  // rule says why, and still holds for bootstrap (anyVendorDeps) and infrastructure (any SDK subpath).
  // The package rules match the bare name too, so they fire before the package is even installed.
  forbidden: [
    { name: 'no-circular', severity: 'error', comment: 'A cycle hides which side owns the dependency.', from: {}, to: { circular: true } },
    { name: 'not-to-unresolvable', severity: 'error', comment: 'An import that resolves to nothing.', from: {}, to: { couldNotResolve: true } },
    {
      name: 'presentation-no-sdk-data-access',
      severity: 'error',
      comment:
        "Presentation never touches the SDK's storage, metrics or runtime config: those are infrastructure (storage/, telemetry/, configuration/), reached through TenderServicesProvider's ports.",
      from: { path: '^src/presentation/' },
      to: { path: sdk('storage', 'metrics', 'config') },
    },
    {
      name: 'no-telemetry-libraries',
      severity: 'error',
      comment: 'Metrics, traces and vitals go through the platform SDK only (docs/observability.md), never OpenTelemetry, a Prometheus client or web-vitals directly.',
      from: { path: '^src/' },
      to: { path: '(^|node_modules/)(@opentelemetry|prom-client|web-vitals)(/|$)' },
    },
    {
      name: 'no-server-state-libraries',
      severity: 'error',
      comment: 'No SWR, axios or ky anywhere: HTTP goes through the SDK ApiClient (ADR 0002, 0007).',
      from: { path: '^src/' },
      to: { path: '(^|node_modules/)(swr|axios|ky)(/|$)' },
    },
    {
      name: 'tanstack-query-only-in-presentation-and-app',
      severity: 'error',
      comment: 'TanStack Query owns caching for the Workflow reads (ADR 0007), and only presentation hooks and the composition root import it. Domain, application, infrastructure and ports never do.',
      from: { path: '^src/', pathNot: '^src/(presentation|app)/' },
      to: { path: '(^|node_modules/)@tanstack(/|$)' },
    },
    {
      name: 'src-not-to-test',
      severity: 'error',
      comment: 'Production code never imports tests or their fixtures.',
      from: { path: '^src/' },
      to: { path: '^test/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Type-only imports are dependencies too (and are told apart: `typeOnlyVendors`).
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'types', 'default'],
      extensions: ['.ts', '.tsx', '.d.ts', '.js', '.json', '.css'],
    },
    // Ambient declarations are not a component (tests live in test/, outside src/).
    exclude: { path: '^(dist|coverage)/|^src/env\\.d\\.ts$' },
  },
}
