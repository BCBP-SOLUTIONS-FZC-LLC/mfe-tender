// @vitest-environment node
// The architecture lint (.dependency-cruiser.cjs, `npm run arch-lint`): each rule is proven to fire on
// a copy of src/ with probe files added, so the component map is enforced, not only declared.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..')
const SDK = '@bcbp-solutions-fzc-llc/frontend-sdk'

interface Violation {
  from: string
  to: string
  rule: { name: string }
}

/** Runs the real config over `dir` and returns its violations. */
function archLint(dir: string): Violation[] {
  let out: string
  try {
    out = execFileSync(
      process.execPath,
      [join(root, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs'), 'src', '--config', join(dir, 'arch-lint.cjs'), '--output-type', 'json'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
  } catch (error) {
    out = (error as { stdout: string }).stdout
  }
  return (JSON.parse(out) as { summary: { violations: Violation[] } }).summary.violations
}

let project: string
const write = (path: string, code: string) => {
  mkdirSync(dirname(join(project, path)), { recursive: true })
  writeFileSync(join(project, path), code)
}

describe('arch-lint', () => {
  beforeAll(() => {
    project = mkdtempSync(join(tmpdir(), 'mfe-tender-arch-lint-'))
    cpSync(join(root, 'src'), join(project, 'src'), { recursive: true })
    cpSync(join(root, 'tsconfig.json'), join(project, 'tsconfig.json'))
    symlinkSync(join(root, 'node_modules'), join(project, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir')
    writeFileSync(
      join(project, 'arch-lint.cjs'),
      `const real = require(${JSON.stringify(join(root, '.dependency-cruiser.cjs'))})\nmodule.exports = { ...real, options: { ...real.options, preserveSymlinks: true } }\n`,
    )
  }, 60_000)
  afterAll(() => rmSync(project, { recursive: true, force: true }))

  it('passes the real src/', () => {
    expect(archLint(project)).toEqual([])
  }, 60_000)

  describe('with probes', () => {
    let found: string[]
    beforeAll(() => {
      write('src/domain/probe.ts', `import { useState } from 'react'\nimport { fixtureTenderRepository } from '../infrastructure/api/fixture-tender-repository'\nimport { createApiClient } from '${SDK}/http'\nexport const p = [useState, fixtureTenderRepository, createApiClient]\n`)
      write('src/application/probe.ts', `import IntakeInboxPage from '../presentation/pages/IntakeInboxPage'\nexport const p = IntakeInboxPage\n`)
      write('src/presentation/pages/Probe.tsx', `import { fixtureTenderRepository } from '../../../src/infrastructure/api/fixture-tender-repository'\nexport const p = fixtureTenderRepository\n`)
      write('src/infrastructure/probe.ts', `import IntakeInboxPage from '../presentation/pages/IntakeInboxPage'\nexport const p = IntakeInboxPage\n`)
      write('src/presentation/components/probe.ts', `import { fixtureTenderRepository } from '../../../src/infrastructure/api/fixture-tender-repository'\nexport const p = fixtureTenderRepository\n`)
      write('src/presentation/pages/ComposeProbe.tsx', `import { tenderRepository } from '../../../src/app/providers/composition'\nexport const p = tenderRepository\n`)
      write('src/infrastructure/react-probe.ts', `import { useState } from 'react'\nexport const p = useState\n`)
      write('src/session/probe.ts', `import type { TenderDetail } from '../domain/entities/tender'\nexport const p = null as unknown as TenderDetail\n`)
      write('src/domain/cycleA.ts', `import { b } from './cycleB'\nexport const a = () => b\n`)
      write('src/domain/cycleB.ts', `import { a } from './cycleA'\nexport const b = () => a\n`)
      write('src/domain/missing.ts', `import { x } from './nowhere'\nexport const m = x\n`)
      write('src/presentation/pages/StorageProbe.tsx', `import { storage } from '${SDK}/storage'\nimport { tryGetConfig } from '${SDK}/config'\nexport const p = [storage, tryGetConfig]\n`)
      write('src/app/bootstrap/otel-probe.ts', `import { metrics } from '@opentelemetry/api'\nexport const p = metrics\n`)
      write('src/infrastructure/query-probe.ts', `import { QueryClient } from '@tanstack/react-query'\nimport axios from 'axios'\nexport const p = [QueryClient, axios]\n`)
      write('src/presentation/hooks/presentation-probe.ts', `import { useQuery } from '@tanstack/react-query'\nexport const p = useQuery\n`)
      write('test/fixtures/probe-fixture.ts', `export const fixture = 1\n`)
      write('src/domain/test-probe.ts', `import { fixture } from '../../test/fixtures/probe-fixture'\nexport const p = fixture\n`)
      write('src/application/ok.ts', `import type { Counter } from '${SDK}/metrics'\nimport { planOutcome } from '../domain/rules/tender-rules'\nexport const ok = (c: Counter) => [c, planOutcome]\n`)
      found = archLint(project).map((v) => `${v.rule.name}: ${v.from} → ${v.to.replace(/^node_modules\/(@bcbp-solutions-fzc-llc\/frontend-sdk\/dist\/[^/]+|[^/]+).*/, '$1')}`)
    }, 60_000)

    it('domain: no React, no other component, no SDK runtime (types only)', () => {
      expect(found).toEqual(expect.arrayContaining([
        'not-in-allowed: src/domain/probe.ts → react',
        'not-in-allowed: src/domain/probe.ts → src/infrastructure/api/fixture-tender-repository.ts',
        'not-in-allowed: src/domain/probe.ts → @bcbp-solutions-fzc-llc/frontend-sdk/dist/http',
      ]))
    })

    it('application: never presentation', () => {
      expect(found).toContain('not-in-allowed: src/application/probe.ts → src/presentation/pages/IntakeInboxPage.tsx')
    })

    it('pages and ui: never infrastructure', () => {
      expect(found).toEqual(expect.arrayContaining([
        'not-in-allowed: src/presentation/pages/Probe.tsx → src/infrastructure/api/fixture-tender-repository.ts',
        'not-in-allowed: src/presentation/components/probe.ts → src/infrastructure/api/fixture-tender-repository.ts',
      ]))
    })

    it('pages: never the composition root', () => {
      expect(found).toContain('not-in-allowed: src/presentation/pages/ComposeProbe.tsx → src/app/providers/composition.ts')
    })

    it('infrastructure: never presentation, and no React', () => {
      expect(found).toEqual(expect.arrayContaining([
        'not-in-allowed: src/infrastructure/probe.ts → src/presentation/pages/IntakeInboxPage.tsx',
        'not-in-allowed: src/infrastructure/react-probe.ts → react',
      ]))
    })

    it('a file in no component fails', () => {
      expect(found).toContain('not-in-allowed: src/session/probe.ts → src/domain/entities/tender.ts')
    })

    it('cycles and unresolvable imports fail', () => {
      expect(found).toEqual(expect.arrayContaining([
        'no-circular: src/domain/cycleA.ts → src/domain/cycleB.ts',
        'not-to-unresolvable: src/domain/missing.ts → ./nowhere',
      ]))
    })

    it('presentation: never the SDK storage or config (named rule)', () => {
      expect(found).toEqual(expect.arrayContaining([
        'presentation-no-sdk-data-access: src/presentation/pages/StorageProbe.tsx → @bcbp-solutions-fzc-llc/frontend-sdk/dist/storage',
        'presentation-no-sdk-data-access: src/presentation/pages/StorageProbe.tsx → @bcbp-solutions-fzc-llc/frontend-sdk/dist/config',
      ]))
    })

    it('no telemetry library, even where any package is allowed (bootstrap)', () => {
      expect(found).toContain('no-telemetry-libraries: src/app/bootstrap/otel-probe.ts → @opentelemetry')
    })

    it('no SWR, axios or ky, and TanStack Query only in presentation and app, installed or not', () => {
      expect(found).toEqual(expect.arrayContaining([
        'tanstack-query-only-in-presentation-and-app: src/infrastructure/query-probe.ts → @tanstack',
        'no-server-state-libraries: src/infrastructure/query-probe.ts → axios',
      ]))
      expect(found.filter((f) => f.includes('presentation-probe') && f.startsWith('tanstack'))).toEqual([])
    })

    it('src never imports test/', () => {
      expect(found).toContain('src-not-to-test: src/domain/test-probe.ts → test/fixtures/probe-fixture.ts')
    })

    it('allows a use case with a domain import and an SDK port type', () => {
      expect(found.filter((v) => v.includes('src/application/ok.ts'))).toEqual([])
    })
  })
})
