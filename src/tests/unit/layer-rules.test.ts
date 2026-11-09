// @vitest-environment node
// The Frontend Architecture Constitution's dependency rules, as eslint.config.js enforces them.
// Each case lints a snippet as if it lived in a layer, so the rules are proven to fire, not only
// declared; the real files pass `npm run lint`.
import { ESLint } from 'eslint'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..')
const eslint = new ESLint({ cwd: root })

/** The layer-rule messages ESLint reports for `code` placed at `file`. */
async function violations(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(root, file) })
  return result!.messages
    .filter((m) => ['@typescript-eslint/no-restricted-imports', 'no-restricted-globals', 'no-restricted-properties'].includes(m.ruleId ?? ''))
    .map((m) => m.message)
}

describe('domain (src/domain/): framework-free and browser-free', () => {
  it('refuses React, the SDK runtime, other layers and the browser', async () => {
    const found = await violations(
      'src/domain/probe.ts',
      `import { useState } from 'react'
       import { createApiClient } from '@bcbp-solutions-fzc-llc/frontend-sdk/http'
       import { fixtureTenderRepository } from '../infrastructure/tender/fixture-repository'
       export const x = [useState, createApiClient, fixtureTenderRepository, localStorage.getItem('k'), window.location.href]`,
    )
    expect(found).toEqual([
      expect.stringContaining('no React'),
      expect.stringContaining('SDK types (ports) only'),
      expect.stringContaining('depends on nothing'),
      expect.stringContaining('browser-free'),
      expect.stringContaining('browser-free'),
    ])
  })

  it('allows SDK types', async () => {
    expect(await violations('src/domain/probe.ts', `import type { Counter } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'\nexport type C = Counter`)).toEqual([])
  })
})

describe('application (src/application/): no React, no browser, infrastructure injected', () => {
  it('refuses React, presentation, infrastructure, the SDK runtime and the browser', async () => {
    const found = await violations(
      'src/application/probe.ts',
      `import { useEffect } from 'react'
       import IntakeInboxPage from '../presentation/pages/IntakeInboxPage'
       import { fixtureTenderRepository } from '../infrastructure/tender/fixture-repository'
       import { getConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
       export const x = [useEffect, IntakeInboxPage, fixtureTenderRepository, getConfig, fetch('/api')]`,
    )
    expect(found).toEqual([
      expect.stringContaining('no React'),
      expect.stringContaining('never presentation'),
      expect.stringContaining('never presentation'),
      expect.stringContaining('runtime is injected'),
      expect.stringContaining('inject the port'),
    ])
  })

  it('allows domain imports, SDK types and the /problem error classes', async () => {
    expect(
      await violations(
        'src/application/probe.ts',
        `import type { Counter } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'\nimport { NetworkError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'\nimport { planOutcome } from '../domain/tender/rules'\nexport const f = (c: Counter) => [c, NetworkError, planOutcome]`,
      ),
    ).toEqual([])
  })
})

describe('pages: never infrastructure; no network, storage or navigation', () => {
  it('refuses infrastructure, the network and storage', async () => {
    const found = await violations(
      'src/presentation/pages/Probe.tsx',
      `import { fixtureTenderRepository } from '../../infrastructure/tender/fixture-repository'
       export const x = [fixtureTenderRepository, fetch('/api'), sessionStorage, window.localStorage, document.location]`,
    )
    expect(found).toEqual([
      expect.stringContaining('never imports infrastructure'),
      expect.stringContaining('call a use case'),
      expect.stringContaining('call a use case'),
      expect.stringContaining('call a use case'),
      expect.stringContaining('call a use case'),
    ])
  })

  it('allows the SDK hooks and the composition root, which this remote still imports directly', async () => {
    expect(
      await violations(
        'src/presentation/pages/Probe.tsx',
        `import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'\nimport { tenderRepository } from '../../app/composition'\nimport { listTenders } from '../../application/tender'\nexport const x = [useT, tenderRepository, listTenders]`,
      ),
    ).toEqual([])
  })
})

describe('infrastructure (src/infrastructure/): implements domain contracts', () => {
  it('refuses presentation, application and app/', async () => {
    const found = await violations(
      'src/infrastructure/probe.ts',
      `import IntakeInboxPage from '../presentation/pages/IntakeInboxPage'
       import { listTenders } from '../application/tender'
       import { tenderRepository } from '../app/composition'
       export const x = [IntakeInboxPage, listTenders, tenderRepository]`,
    )
    expect(found).toEqual([
      expect.stringContaining('implements domain contracts'),
      expect.stringContaining('implements domain contracts'),
      expect.stringContaining('implements domain contracts'),
    ])
  })

  it('may use the SDK runtime, the domain and the mocks', async () => {
    expect(
      await violations(
        'src/infrastructure/probe.ts',
        `import { getServiceMeter } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'\nimport type { TenderRepository } from '../domain/tender/repository'\nimport { MOCK_TENDERS } from '../mocks/tenders'\nexport const c = [getServiceMeter, MOCK_TENDERS] as const\nexport type R = TenderRepository`,
      ),
    ).toEqual([])
  })
})

describe('app/ (the composition root) is not restricted by these rules', () => {
  it('composition.ts wires the fixture adapter', async () => {
    expect(
      await violations(
        'src/app/composition.ts',
        `import { fixtureTenderRepository } from '../infrastructure/tender/fixture-repository'\nimport IntakeInboxPage from '../presentation/pages/IntakeInboxPage'\nexport const r = [fixtureTenderRepository, IntakeInboxPage]`,
      ),
    ).toEqual([])
  })
})
