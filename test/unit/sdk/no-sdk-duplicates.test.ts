// @vitest-environment node
// As web-shell test/unit/no-sdk-duplicates.test.ts: a re-implementation usually keeps the SDK's name,
// and a hand-built problem body drifts from what the SDK parses.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..')
const sdkDist = join(root, 'node_modules/@bcbp-solutions-fzc-llc/frontend-sdk/dist')

const walk = (dir: string, ext: RegExp): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name), ext) : ext.test(e.name) ? [join(dir, e.name)] : [],
  )

/** Every name the SDK exports from its public subpaths (dist/<subpath>/index.d.ts). */
function sdkExports(): Map<string, string> {
  const names = new Map<string, string>()
  for (const sub of readdirSync(sdkDist, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    let dts: string
    try {
      dts = readFileSync(join(sdkDist, sub.name, 'index.d.ts'), 'utf8')
    } catch {
      continue
    }
    for (const [, list] of dts.matchAll(/export (?:type )?\{([^}]*)\}/g)) {
      for (const part of list!.split(',')) {
        const name = part.trim().split(/\s+as\s+/).pop()
        if (name) names.set(name, `/${sub.name}`)
      }
    }
  }
  return names
}

function posix(file: string): string {
  return relative(root, file).replaceAll('\\', '/')
}

/** Production source, the dev/build config, and the browser server. Vitest lives in test/ and is not this remote's code. */
const ownFiles = [
  ...walk(join(root, 'src'), /\.(ts|tsx)$/),
  ...walk(join(root, 'config'), /\.(mjs|ts)$/),
  join(root, 'test/browser/server.ts'),
]

// The SDK's formatDate takes a Date. This one takes an ISO calendar date and calls that function.
const NOT_A_COPY = new Set(['src/presentation/components/ui.tsx:formatDate'])

const MODULE_LEVEL_DECLARATION = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z_$][\w$]*)/gm

describe('no re-implementation of an SDK export', () => {
  it('reads the SDK exports (sanity: the guard is not vacuous)', () => {
    const sdk = sdkExports()
    expect(sdk.size).toBeGreaterThan(100)
    for (const known of ['loadRemote', 'createOidcProvider', 'storage', 'mockProblem', 'getServiceMeter']) expect(sdk.has(known)).toBe(true)
  })

  it('no module-level name in this remote is an SDK export', () => {
    const sdk = sdkExports()
    const collisions = ownFiles.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(MODULE_LEVEL_DECLARATION)]
        .map((m) => m[1]!)
        .filter((name) => sdk.has(name) && !NOT_A_COPY.has(`${posix(file)}:${name}`))
        .map((name) => `${posix(file)}: "${name}" is exported by the SDK (${sdk.get(name)}); import it instead and delete this copy`),
    )
    expect(collisions).toEqual([])
  })

  it('catches a collision (the check itself works)', () => {
    const sdk = sdkExports()
    const probe = 'export function loadRemote() {}\nconst storage = 1\n  const navigate = 2\nimport { type Workspace } from "x"\n'
    expect([...probe.matchAll(MODULE_LEVEL_DECLARATION)].map((m) => m[1]).filter((n) => sdk.has(n!))).toEqual(['loadRemote', 'storage'])
  })
})

describe('no hand-built problem responses', () => {
  // A problem body as an object literal, or a ProblemError built from one (the SDK's parse is the only
  // source: parseProblemResponse(mockProblem(...)), as test/fixtures/problem.ts does).
  const HAND_BUILT = /\{\s*(?:type:\s*['"]about:blank['"]|title:\s*['"](?:Unauthorized|Forbidden|Not Found|Bad Request|Conflict|Too Many Requests|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout)['"])|new ProblemError\(\s*\{/

  it('tests and config use the SDK mockProblem', () => {
    const files = [
      ...walk(join(root, 'test'), /\.(ts|tsx)$/),
      ...walk(join(root, 'config'), /\.(mjs|ts)$/),
    ].filter((file) => !file.endsWith('no-sdk-duplicates.test.ts'))
    const found = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => (HAND_BUILT.test(line) ? [`${posix(file)}:${i + 1}: hand-built problem body; use mockProblem`] : [])),
    )
    expect(found).toEqual([])
  })

  it('catches a hand-built one (the check itself works)', () => {
    expect(HAND_BUILT.test("Response.json({ title: 'Unauthorized', status: 401 })")).toBe(true)
    expect(HAND_BUILT.test('new ProblemError({ type: entry.id, title: t, status: 503, extensions: {} })')).toBe(true)
    expect(HAND_BUILT.test('mockProblem(PlatformProblemTypes.Unauthorized)')).toBe(false)
    expect(HAND_BUILT.test('new ProblemError(SERVICE_UNAVAILABLE)')).toBe(false)
  })
})
