// Architecture lint for mfe-tender: the Frontend Architecture Constitution's layers, written the
// way web-shell's .dependency-cruiser.cjs writes them (named components, an allow-list, npm only
// where a component is allowed to use packages). `npm run arch-lint`; CI runs it in Validate / Quality.
//
// The folders are this remote's, including the compatibility facades (src/i18n.ts, src/metrics.ts,
// src/data, src/types) and the UI that has not moved to a design-system package yet
// (src/components, src/hooks, src/theme, src/lib, src/mocks).
//
// domain and application stay free of npm. presentation reaches infrastructure only through the
// facades and the composition root (src/app), which is the one place that wires the fixture adapter.

/** @type {Record<string, string>} */
const COMPONENTS = {
  domain: '^src/domain/',
  application: '^src/application/',
  infrastructure: '^src/infrastructure/',
  mocks: '^src/mocks/',
  types: '^src/types/',
  data: '^src/data/',
  facades: '^src/(i18n|metrics)\\.ts$',
  lib: '^src/lib/',
  components: '^src/components/',
  theme: '^src/theme/',
  hooks: '^src/hooks/',
  presentation: '^src/presentation/',
  app: '^src/app/',
  entry: '^src/App\\.tsx$',
}

/** Other components each one may import, besides itself. */
const MAY_DEPEND_ON = {
  domain: [],
  application: ['domain'],
  infrastructure: ['domain', 'mocks'],
  mocks: ['types'],
  types: ['domain'],
  data: ['infrastructure'],
  facades: ['infrastructure'],
  lib: [],
  components: ['facades', 'lib', 'types', 'theme'],
  theme: ['facades'],
  hooks: ['app', 'application', 'data', 'facades', 'types'],
  presentation: ['app', 'application', 'components', 'hooks', 'facades', 'lib', 'types'],
  app: ['presentation', 'components', 'hooks', 'theme', 'facades', 'infrastructure', 'domain', 'entry'],
  entry: ['app'],
}

/** Components that may import npm packages (React, the platform SDK, daisyUI, fonts). */
const VENDOR_ALLOWED = ['infrastructure', 'components', 'theme', 'hooks', 'presentation', 'app']

const allowed = [
  ...Object.keys(COMPONENTS).map((name) => ({
    comment: `${name} may use its own files.`,
    from: { path: COMPONENTS[name] },
    to: { path: COMPONENTS[name] },
  })),
  ...Object.entries(MAY_DEPEND_ON)
    .filter(([, targets]) => targets.length > 0)
    .map(([name, targets]) => ({
      comment: `${name} may depend on ${targets.join(', ')}.`,
      from: { path: COMPONENTS[name] },
      to: { path: targets.map((target) => COMPONENTS[target]).join('|') },
    })),
  {
    comment: `Only ${VENDOR_ALLOWED.join(', ')} may import packages. domain and application stay framework-free.`,
    from: { path: VENDOR_ALLOWED.map((name) => COMPONENTS[name]).join('|') },
    to: { dependencyTypes: ['npm', 'npm-dev', 'npm-peer', 'npm-optional', 'npm-no-pkg', 'npm-unknown', 'core'] },
  },
  {
    comment: 'Styles and images are not a layer. The design-system package replaces src/components when it exists.',
    from: { path: '^src/' },
    to: { path: '\\.(css|png|jpe?g|gif|svg|webp|avif)$' },
  },
  {
    comment: 'src/env.d.ts declares asset modules and ImportMeta for every component.',
    from: { path: '^src/' },
    to: { path: '^src/env\\.d\\.ts$' },
  },
]

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  allowed,
  allowedSeverity: 'error',
  forbidden: [
    {
      name: 'presentation-no-infrastructure',
      comment: 'Pages reach storage, metrics and the catalog through src/metrics.ts, src/i18n.ts and the composition root, not infrastructure/.',
      severity: 'error',
      from: { path: '^src/presentation/' },
      to: { path: '^src/infrastructure/' },
    },
    {
      name: 'no-telemetry-libraries',
      comment: 'Metrics go through the platform SDK only, never OpenTelemetry, a Prometheus client or web-vitals directly.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: 'node_modules/(@opentelemetry|prom-client|web-vitals)/' },
    },
    {
      name: 'no-server-state-libraries',
      comment: "Server state is the platform SDK's useApi: no TanStack Query, SWR, axios or ky.",
      severity: 'error',
      from: { path: '^src/' },
      to: { path: 'node_modules/(@tanstack|swr|axios|ky)/' },
    },
    {
      name: 'no-circular',
      comment: 'No import cycles.',
      severity: 'error',
      from: { path: '^src/' },
      to: { circular: true },
    },
    {
      name: 'src-not-to-test',
      comment: 'Production code never imports tests or their fixtures.',
      severity: 'error',
      from: { path: '^src/(?!tests/)' },
      to: { path: '^src/tests/' },
    },
    {
      name: 'no-unresolvable',
      comment: 'Every import resolves.',
      severity: 'error',
      from: { path: '^src/' },
      to: { couldNotResolve: true },
    },
  ],
  options: {
    exclude: { path: '^(src/tests|dist|coverage)/' },
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.json', '.d.ts', '.css'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
}
