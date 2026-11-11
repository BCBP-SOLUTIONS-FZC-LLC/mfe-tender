// @vitest-environment node
// As web-shell test/unit/shell-text.test.ts: presentation has no hard-coded user-facing text.
// The catalogue itself is pinned by test/unit/i18n/catalog.test.ts.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const BRAND = new Set(['BCBP SOLUTIONS', 'BCBP Solutions', 'BCBP', 'SOLUTIONS', 'Beyond Code'])
/** A catalogue key, not text. */
const KEY = /^[a-z][A-Za-z]*(\.[A-Za-z0-9]+)+$/
/** Attributes whose value a person reads or hears. */
const READ_ATTRIBUTES = /^(aria-(label|description|roledescription|placeholder|valuetext)|alt|title|placeholder|label)$/
/** JSX keeps `&gt;` as text; a chevron is not a sentence. */
const shown = (text: string) => text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')
const words = (text: string) => {
  const value = shown(text).trim()
  return /[A-Za-z]/.test(value) && !BRAND.has(value) && !KEY.test(value)
}

/** User-facing literals in a .ts/.tsx source, found through the TypeScript syntax tree. */
function literals(fileName: string, source: string): string[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) found.push(node.text.replace(/\s+/g, ' ').trim())
    else if (ts.isJsxExpression(node) && ts.isJsxElement(node.parent) && node.expression && ts.isStringLiteralLike(node.expression)) found.push(node.expression.text)
    else if (ts.isJsxAttribute(node) && READ_ATTRIBUTES.test(node.name.getText(file)) && node.initializer) {
      const init = node.initializer
      if (ts.isStringLiteral(init)) found.push(init.text)
      else if (ts.isJsxExpression(init) && init.expression && ts.isStringLiteralLike(init.expression)) found.push(init.expression.text)
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      ['textContent', 'innerText'].includes(node.left.name.text) &&
      ts.isStringLiteralLike(node.right)
    ) {
      found.push(node.right.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found.filter(words)
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}

describe('no hard-coded user-facing text', () => {
  const root = join(import.meta.dirname, '..', '..', '..', 'src')
  // Everything that renders: pages, components and features, the shell layout, and the shared UI.
  const presentation = [...files(join(root, 'presentation')), ...files(join(root, 'app')), ...files(join(root, 'shared'))]

  it.each(presentation.map((f) => [f.slice(root.length + 1).replaceAll('\\', '/'), f]))('%s', (_name, file) => {
    expect(literals(file, readFileSync(file, 'utf8'))).toEqual([])
  })

  it('catches each kind of literal (probe)', () => {
    const probe = `export const P = () => (
      <section aria-roledescription="carousel" aria-label={'Highlights'}>
        <p>
          We couldn't sign you in. <a href="/x">Try again</a>
        </p>
        <span>{'Sign in'}</span>
        <h1 title="session.ended.title">BCBP</h1>
      </section>
    )
    el.textContent = 'Unavailable'`
    expect(literals('probe.tsx', probe)).toEqual(['carousel', 'Highlights', "We couldn't sign you in.", 'Try again', 'Sign in', 'Unavailable'])
  })
})
