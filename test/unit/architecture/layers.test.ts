// The Frontend Architecture Constitution's structure and dependency rules for src/ (ADR 0004, 0005):
//   Presentation → Application → Domain; Infrastructure implements Domain contracts;
//   app/ is the composition root; shared/ depends on nothing of ours.
// Each file's relative imports are resolved to the layer they land in, and checked against what that
// layer may use. A light, graph-free twin of `npm run arch-lint` (.dependency-cruiser.cjs, proven by
// arch-lint.test.ts): it runs in `npm test` with no extra tooling.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../..')
const SRC = join(ROOT, 'src')
const LAYERS = ['app', 'presentation', 'application', 'domain', 'infrastructure', 'shared'] as const
type Layer = (typeof LAYERS)[number]
/** Not a layer: bundled images, imported by the components that show them. */
const ASSETS = 'assets'
/** Top-level files: the federation expose, ambient types and the global stylesheet. */
const ROOT_FILES = ['App.tsx', 'env.d.ts', 'index.css']

/**
 * Which of our layers each layer may import (besides itself). presentation → app is the declared
 * exception: pages read the composition root's services and the shell layout's outlet context
 * (CONTRIBUTING.md § Architecture lint).
 */
const ALLOWED: Record<Layer, readonly string[]> = {
  // …and src/App (the federation expose, which main.tsx renders) and the global stylesheet.
  app: ['presentation', 'application', 'domain', 'infrastructure', 'shared', 'App', 'index.css'],
  presentation: ['app', 'application', 'domain', 'shared', ASSETS],
  application: ['domain'],
  domain: [],
  infrastructure: ['domain', 'shared'],
  shared: [],
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(name) && !name.endsWith('.d.ts') ? [p] : []
  })
}

const sources = files(SRC).map((f) => ({ file: relative(ROOT, f), text: readFileSync(f, 'utf8') }))
const layerOf = (file: string) => relative(SRC, file).split('/')[0]!
const imports = (text: string) => [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!)

describe('src/ layout', () => {
  it('has exactly the constitution\'s top-level layers, plus bundled assets', () => {
    const top = readdirSync(SRC).filter((n) => statSync(join(SRC, n)).isDirectory()).sort()
    expect(top).toEqual([...LAYERS, ASSETS].sort())
  })

  it('keeps tests out of src/ (they live in test/)', () => {
    expect(sources.filter(({ file }) => /\.(test|spec)\.tsx?$/.test(file)).map(({ file }) => file)).toEqual([])
  })

  it('has only the federation expose, ambient types and the stylesheet at the top level', () => {
    const top = readdirSync(SRC).filter((n) => !statSync(join(SRC, n)).isDirectory()).sort()
    expect(top).toEqual([...ROOT_FILES].sort())
  })

  it('src/App.tsx only re-exports the routes module (the shell preset exposes this file)', () => {
    const app = readFileSync(join(SRC, 'App.tsx'), 'utf8')
    expect(imports(app)).toEqual(['./app/routes', './app/routes'])
  })
})

describe('dependency rules', () => {
  it.each(LAYERS.map((l) => [l]))('%s imports only the layers it may use', (layer) => {
    const offenders = sources
      .filter(({ file }) => layerOf(join(ROOT, file)) === layer)
      .flatMap(({ file, text }) =>
        imports(text)
          .filter((spec) => spec.startsWith('.'))
          .map((spec) => ({ spec, target: layerOf(normalize(join(dirname(join(ROOT, file)), spec))) }))
          .filter(({ target }) => target !== layer && !ALLOWED[layer].includes(target))
          .map(({ spec, target }) => `${file} → ${target} (${spec})`),
      )
    expect(offenders).toEqual([])
  })

  it('keeps domain/ and application/ framework-free: no package import, no browser API', () => {
    const offenders = sources
      .filter(({ file }) => ['domain', 'application'].includes(layerOf(join(ROOT, file))))
      .filter(
        ({ text }) =>
          imports(text).some((spec) => !spec.startsWith('.')) ||
          /\b(window|document|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|navigator)\b\s*[.(]/.test(text),
      )
      .map(({ file }) => file)
    expect(offenders).toEqual([])
  })

  it('keeps data access in infrastructure/: presentation/ never imports the SDK\'s storage, metrics or config', () => {
    const offenders = sources
      .filter(({ file }) => layerOf(join(ROOT, file)) === 'presentation')
      .filter(({ text }) => /from ['"]@bcbp-solutions-fzc-llc\/frontend-sdk\/(storage|metrics|config)['"]/.test(text))
      .map(({ file }) => file)
    expect(offenders).toEqual([])
  })

  it('keeps shared/ free of React components and our other layers', () => {
    const offenders = sources
      .filter(({ file }) => layerOf(join(ROOT, file)) === 'shared')
      .flatMap(({ file, text }) =>
        imports(text)
          .filter((spec) => spec.startsWith('.'))
          .filter((spec) => layerOf(normalize(join(dirname(join(ROOT, file)), spec))) !== 'shared')
          .map((spec) => `${file} (${spec})`),
      )
    expect(offenders).toEqual([])
  })
})
