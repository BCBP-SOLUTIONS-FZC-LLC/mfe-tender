// Flat config: TypeScript + React hooks, with the platform's rules (SDK imports through public
// subpaths, no identity headers, no raw storage, no unsafe HTML, API route templates).
import platform from '@bcbp-solutions-fzc-llc/eslint-plugin'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Layer rule building blocks, as web-shell's eslint.config.js. The dependency graph is
// .dependency-cruiser.cjs (`npm run arch-lint`); these rules add editor feedback and the browser
// globals a graph cannot see. src/tests/unit/layer-rules.test.ts proves each fires.
const REACT = ['react', 'react/*', 'react-dom', 'react-dom/*', 'react-router-dom']
const SDK = ['@bcbp-solutions-fzc-llc/frontend-sdk', '@bcbp-solutions-fzc-llc/frontend-sdk/*']
/** Every folder a pure layer must not reach. */
const LAYERS = ['**/app/**', '**/presentation/**', '**/application/**', '**/domain/**', '**/infrastructure/**', '**/components/**', '**/hooks/**', '**/mocks/**', '**/theme/**', '**/data/**', '**/lib/**']
/** What domain and application code may not touch: the browser. */
const BROWSER_GLOBALS = ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch', 'XMLHttpRequest', 'history', 'globalThis', 'self', 'open']
/** Pages render the DOM, but do not reach the network, storage or navigation themselves. */
const PRESENTATION_GLOBALS = ['fetch', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'indexedDB', 'location', 'history', 'navigator', 'open']
const PRESENTATION = 'Presentation does not reach the network, storage or navigation: call a use case it is given.'
/** Presentation's restricted globals through window, globalThis, self, and document.location. */
function browserProperties(message) {
  const objects = ['window', 'globalThis', 'self']
  return [
    ...objects.flatMap((object) => PRESENTATION_GLOBALS.map((property) => ({ object, property, message }))),
    { object: 'document', property: 'location', message },
  ]
}

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'test-results', 'playwright-report'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  { files: ['src/**/*.{ts,tsx}'], ignores: ['src/tests/**'], ...platform.configs.recommended },
  // Domain and application match web-shell: no React, no SDK runtime, no other layer, no browser.
  // Infrastructure implements domain contracts and the fixture adapter, so it may read mocks.
  // Pages still import the SDK and app/composition (declared in .dependency-cruiser.cjs); ESLint
  // here stops them importing infrastructure/ directly, and using the network, storage or navigation.
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [
        { group: REACT, message: 'Domain is framework-free: no React.' },
        { group: SDK, allowTypeImports: true, message: 'Domain may use SDK types (ports) only, not its runtime.' },
        { group: LAYERS.filter((l) => l !== '**/domain/**'), message: 'Domain depends on nothing in the remote.' },
      ] }],
      'no-restricted-globals': ['error', ...BROWSER_GLOBALS.map((name) => ({ name, message: 'Domain is browser-free.' }))],
    },
  },
  {
    files: ['src/application/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [
        { group: REACT, message: 'Application has no React.' },
        { regex: '^@bcbp-solutions-fzc-llc/frontend-sdk(?!/problem$)(/.*)?$', allowTypeImports: true, message: 'Application uses SDK types (ports) and /problem errors; the runtime is injected by the composition root.' },
        { group: ['**/infrastructure/**', '**/presentation/**', '**/app/**', '**/components/**', '**/hooks/**', '**/mocks/**'], message: 'Application reaches infrastructure only through injected ports, and never presentation or app/.' },
      ] }],
      'no-restricted-globals': ['error', ...BROWSER_GLOBALS.map((name) => ({ name, message: 'Application is browser-free: inject the port.' }))],
    },
  },
  {
    files: ['src/infrastructure/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [
        { group: ['**/presentation/**', '**/application/**', '**/app/**'], message: 'Infrastructure implements domain contracts: it never imports presentation, application or app/.' },
      ] }],
    },
  },
  {
    files: ['src/presentation/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [
        { group: ['**/infrastructure/**'], message: 'Presentation never imports infrastructure: use the facades or a use case.' },
      ] }],
      'no-restricted-globals': ['error', ...PRESENTATION_GLOBALS.map((name) => ({ name, message: PRESENTATION }))],
      'no-restricted-properties': ['error', ...browserProperties(PRESENTATION)],
    },
  },
  {
    files: ['**/*.{js,mjs}', '.github/**/*.{js,mjs}', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    // Tests drive the real browser APIs the SDK wraps (storage, DOM) to set up fixtures.
    files: ['src/tests/**/*.{ts,tsx}', 'test/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
)
