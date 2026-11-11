// The runtime config files this repo ships pass the SDK's own schema (strict: an unknown key, or a
// URL not in normal form, rejects the whole file, and the standalone page then runs with no config and
// logs out to the page root). public/config/runtime.json is the image's default, which each environment
// mounts its own over; config/runtime.local.json is what the dev and preview servers serve.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { RuntimeConfigSchema } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '../../..')
const read = (file: string) => JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as unknown

describe('shipped runtime config files', () => {
  it.each(['public/config/runtime.json', 'config/runtime.local.json'])('%s passes the SDK schema', (file) => {
    const result = RuntimeConfigSchema.safeParse(read(file))
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true)
  })

  it('the dev config names the local environment and the local web-shell as the sign-in page', () => {
    const local = RuntimeConfigSchema.parse(read('config/runtime.local.json'))
    expect(local.environment).toBe('local')
    expect(local.auth.signInUrl).toBe('http://localhost:5001/')
  })

  it('names no environment and no sign-in page (each environment mounts its own)', () => {
    // An image default that named an environment would make every deployment that forgot its own
    // file run as that environment (SDK 1.0.0-alpha.6 takes the standalone identity from it).
    const shipped = RuntimeConfigSchema.parse(read('public/config/runtime.json'))
    expect(shipped.environment).toBeUndefined()
    expect(shipped.auth.signInUrl).toBeUndefined()
  })

  it('uses the shell\'s workspace prefix, so workspaceBasename finds /t/<slug>', () => {
    const shipped = RuntimeConfigSchema.parse(read('public/config/runtime.json'))
    expect(shipped.auth.workspacePathPrefix).toBe('/t/')
    expect(shipped.i18n.supportedLocales).toContain(shipped.i18n.defaultLocale)
  })

  it('a key the schema does not know rejects the file', () => {
    const withTypo = { ...(read('public/config/runtime.json') as object), unknownKey: true }
    expect(RuntimeConfigSchema.safeParse(withTypo).success).toBe(false)
  })
})
