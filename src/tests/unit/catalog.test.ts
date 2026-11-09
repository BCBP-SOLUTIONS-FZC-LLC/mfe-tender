import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EN_MESSAGES } from '../../i18n'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (dir === 'src' && name === 'tests') return []
      return sources(path)
    }
    return /\.tsx?$/.test(name) ? [path] : []
  })
}

// t('key'), t(APP_ID, 'key') and t('key', { … }); keys built at runtime (language.<locale>) are listed by hand.
const KEY = /\bt\(\s*(?:APP_ID\s*,\s*)?'([\w.]+)'/g
const DYNAMIC = ['language.en']

const used = new Set<string>(DYNAMIC)
for (const file of sources('src')) {
  for (const match of readFileSync(file, 'utf8').matchAll(KEY)) used.add(match[1]!)
}

describe('message catalog', () => {
  it('has every key the source uses', () => {
    expect([...used].filter((key) => !(key in EN_MESSAGES)).sort()).toEqual([])
  })

  it('has no key the source no longer uses', () => {
    expect(Object.keys(EN_MESSAGES).filter((key) => !used.has(key)).sort()).toEqual([])
  })

  it('keeps each screen under its own prefix', () => {
    for (const name of readdirSync('src/infrastructure/configuration/locales/en')) {
      const prefix = `${name.replace(/\.json$/, '')}.`
      const keys = Object.keys(JSON.parse(readFileSync(join('src/infrastructure/configuration/locales/en', name), 'utf8')) as object)
      expect(keys.filter((key) => !key.startsWith(prefix)), name).toEqual([])
    }
  })
})
