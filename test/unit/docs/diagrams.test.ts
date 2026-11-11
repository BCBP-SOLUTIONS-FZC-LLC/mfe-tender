// ARCHITECTURE.md embeds the diagrams in docs/architecture/mermaid/*.mmd, and docs/pipeline/README.md
// those in docs/pipeline/mermaid/*.mmd. Each fence must equal its source, and each source must be
// embedded, so the two never drift.
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../../..')
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')
const mmd = (dir: string) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.mmd'))
const count = (text: string) => (text.match(/```mermaid/g) ?? []).length

/** ARCHITECTURE.md names each source above its fence: `> Source: [`docs/…/x.mmd`](…)`. */
const architecture = read('ARCHITECTURE.md')
const architectureFences = [
  ...architecture.matchAll(
    /> Source: \[`docs\/architecture\/mermaid\/([^`]+)`\]\([^)]*\)\n\n```mermaid\n([\s\S]*?)\n```/g,
  ),
].map((m) => ({ file: m[1]!, body: m[2]! }))

/** docs/pipeline/README.md names each source below its fence: `Source: [`mermaid/x.mmd`](…)`. */
const pipeline = read('docs/pipeline/README.md')
const pipelineFences = [...pipeline.matchAll(/```mermaid\n([\s\S]*?)\n```\n\nSource: \[`mermaid\/([^`]+)`\]/g)].map(
  (m) => ({ body: m[1]!, file: m[2]! }),
)

describe.each([
  ['ARCHITECTURE.md', architecture, architectureFences, 'docs/architecture/mermaid'],
  ['docs/pipeline/README.md', pipeline, pipelineFences, 'docs/pipeline/mermaid'],
] as const)('%s diagrams', (_doc, text, fences, dir) => {
  it('names a source for every mermaid fence', () => {
    expect(fences.length).toBe(count(text))
  })

  it.each(mmd(dir))('embeds %s exactly', (file) => {
    const fence = fences.find((f) => f.file === file)
    expect(fence, `${file} is not embedded`).toBeDefined()
    expect(fence!.body).toBe(read(`${dir}/${file}`).trimEnd())
  })
})
