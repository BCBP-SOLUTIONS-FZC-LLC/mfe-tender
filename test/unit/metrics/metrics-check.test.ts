// @vitest-environment node
// .github/scripts/metrics-check.mjs, as web-shell test/unit/metrics-check.test.ts does for the shell.
// The SDK's InvalidMetricError is the verdict. These tests check that the script finds the metrics,
// passes that verdict through, and adds what the SDK cannot see (foreign APIs, the inventory).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { check, findMetrics, inventoryNames, remoteIdentity, sdkVerdict, useIdentity } from '../../../.github/scripts/metrics-check.mjs'
import { METRICS } from '../../../src/infrastructure/telemetry/metrics'

const root = join(import.meta.dirname, '..', '..', '..')
const PREFIX = 'tender_management_tenders'
const svc = (name: string, type: 'counter' | 'histogram' = 'counter', labels: string[] = []) =>
  sdkVerdict({ tier: 'service', type, name, labels })

beforeAll(() => useIdentity({ domain: 'tender_management', service: 'tenders' }))

describe("the SDK's verdict, passed through", () => {
  it('accepts what the SDK accepts', () => {
    expect(svc(`${PREFIX}_actions_total`, 'counter', ['action', 'outcome'])).toEqual([])
    expect(svc(`${PREFIX}_boot_seconds`, 'histogram')).toEqual([])
  })

  it('reports each rule the SDK enforces, with its rule name', () => {
    expect(svc('tenders_x_total')).toEqual([expect.stringMatching(/^namespace:/)])
    expect(svc(`${PREFIX}_x_ms`, 'histogram')).toEqual([expect.stringMatching(/^suffix:/)])
    expect(svc(`${PREFIX}_y_total`, 'counter', ['tenant_id'])).toEqual([expect.stringMatching(/^prohibited_label:/)])
    expect(svc(`${PREFIX}_z_total`, 'counter', ['environment'])).toEqual([expect.stringMatching(/^required_labels:/)])
    expect(svc('platform_custom_total')).toEqual([expect.stringMatching(/^namespace:/)])
    expect(sdkVerdict({ tier: 'domain', type: 'counter', name: 'tender_management_unknown_total', labels: [] })).toEqual([
      expect.stringMatching(/^registry:/),
    ])
  })
})

describe('findMetrics', () => {
  it('reads meters held in a variable, inline, and through METRICS.<key>', () => {
    const source = [
      'export const METRICS = {',
      '  actions: {',
      `    name: '${PREFIX}_actions_total',`,
      "    labels: ['action', 'outcome'],",
      '  },',
      '}',
      'const meter = getServiceMeter()',
      "const a = meter.counter(METRICS.actions.name, 'A.', METRICS.actions.labels)",
      `getServiceMeter().histogram("${PREFIX}_b_seconds", "B.", [])`,
    ].join('\n')
    const { metrics, problems } = findMetrics(source)
    expect(problems).toEqual([])
    expect(metrics.map(({ tier, type, name, labels }) => ({ tier, type, name, labels }))).toEqual([
      { tier: 'service', type: 'counter', name: `${PREFIX}_actions_total`, labels: ['action', 'outcome'] },
      { tier: 'service', type: 'histogram', name: `${PREFIX}_b_seconds`, labels: [] },
    ])
  })

  it('reports metrics created outside the SDK, and names or labels that are not literals', () => {
    const { problems } = findMetrics(`
      import client from 'prom-client'
      const m = metrics.getMeter('x'); m.createCounter('y')
      const s = getServiceMeter(); s.counter(NAME, 'h', [])
      s.counter('${PREFIX}_z_total', 'h', LABELS)
    `)
    expect(problems.map((p) => p.message)).toEqual([
      expect.stringContaining('prom-client'),
      expect.stringContaining('OpenTelemetry metrics API'),
      expect.stringContaining('OpenTelemetry metrics API'),
      expect.stringContaining('string literal'),
      expect.stringContaining('array literal'),
    ])
  })

  it('ignores counter() on anything that is not an SDK meter', () => {
    expect(findMetrics(`const x = other(); x.counter('whatever')`).metrics).toEqual([])
  })
})

describe('inventory and identity', () => {
  it('lists the backticked names of the Metric inventory table only', () => {
    const md = `## Metric inventory\n\n| Metric |\n|---|\n| \`${PREFIX}_a_total\` |\n\n### Labels\n\n| \`outcome\` | x |\n\n## Other\n\n| \`not_this\` | x |\n`
    expect([...inventoryNames(md)]).toEqual([`${PREFIX}_a_total`])
  })

  it('reads APP_ID and the observability domain row', () => {
    expect(remoteIdentity("export const APP_ID = 'tenders'\n", '| `domain` | `tender_management` |')).toEqual({
      service: 'tenders',
      domain: 'tender_management',
    })
    expect(() => remoteIdentity('nothing', 'nothing')).toThrow(/not found/)
  })

  it('fails a compliant metric that the inventory does not list, and a broken one twice', () => {
    const files = [{ path: 'src/x.ts', source: `getServiceMeter().counter('${PREFIX}_c_total', 'C.', [])\ngetServiceMeter().counter('bad', 'B.', [])` }]
    expect(check({ files, inventory: new Set([`${PREFIX}_c_total`]) })).toEqual([
      expect.stringMatching(/^src\/x\.ts:2: [a-z_]+: /),
      'src/x.ts:2: "bad" is not in docs/observability.md § Metric inventory',
    ])
  })
})

describe('this repository', () => {
  it('passes: identity from the catalog and the observability doc, and the inventory lists exactly the metrics src/ defines', () => {
    const identity = remoteIdentity(
      readFileSync(join(root, 'src/shared/constants/app.ts'), 'utf8'),
      readFileSync(join(root, 'docs/observability.md'), 'utf8'),
    )
    expect(identity).toEqual({ service: 'tenders', domain: 'tender_management' })
    expect([...inventoryNames(readFileSync(join(root, 'docs/observability.md'), 'utf8'))].sort()).toEqual(Object.values(METRICS).map((m) => m.name).sort())
    const source = readFileSync(join(root, 'src/infrastructure/telemetry/metrics.ts'), 'utf8')
    expect(check({ files: [{ path: 'src/infrastructure/telemetry/metrics.ts', source }], inventory: inventoryNames(readFileSync(join(root, 'docs/observability.md'), 'utf8')) })).toEqual([])
  })
})
