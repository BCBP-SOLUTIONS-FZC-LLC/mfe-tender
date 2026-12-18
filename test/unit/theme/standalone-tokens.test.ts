import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f)
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(p) ? [p] : []
  })

describe('standalone token file', () => {
  const css = read('src/app/bootstrap/standalone-tokens.css')
  const used = new Set<string>()
  for (const f of [...walk('src'), 'tailwind.config.js']) {
    if (f.endsWith('standalone-tokens.css')) continue
    for (const m of read(f).matchAll(/var\((--aura-[a-z0-9-]+)/g)) used.add(m[1])
  }

  it('defines every --aura token the source reads, in light and dark', () => {
    const dark = css.slice(css.indexOf("html[data-theme='dark']"))
    for (const name of used) {
      expect(css, name).toContain(`${name}:`)
      expect(dark, `${name} (dark)`).toContain(`${name}:`)
    }
  })

  it('is imported by the standalone entry only', () => {
    expect(read('src/app/bootstrap/main.tsx')).toContain('standalone-tokens.css')
    expect(read('src/index.css')).not.toContain('standalone-tokens')
  })
})
