// @vitest-environment node
// monitoring/ against this remote's metric contract (src/infrastructure/telemetry/metrics.ts and the
// vocabularies in src/domain/events/tender-events.ts), as platform-reactcommon's test/unit/monitoring
// checks its own against the registry: every metric the rules, the SLOs and the dashboard query is one
// this remote defines, with only its own labels and values; every defined metric is on the dashboard;
// recording rules follow level:metric:operations and are defined before use; every alert has a severity,
// a summary, a description and a runbook that exists; and the SLO objectives are the alert thresholds.
// promtool's syntax check and the alert unit tests are `npm run rules-check` / `dashboards-check`.
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  ACTION_OUTCOMES,
  LLM_OPERATIONS,
  LOAD_OUTCOMES,
  LOAD_RESOURCES,
  METRICS,
  STEP_UP_ACTIONS,
  TENDER_ACTIONS,
} from '../../../src/infrastructure/telemetry/metrics'

const ROOT = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const PREFIX = 'tender_management_tenders'
const IDENTITY: Record<string, string> = { domain: 'tender_management', service: 'tenders' }
const CONST_LABELS = ['domain', 'service', 'environment']

/** Each metric's label → allowed values. Kept equal to METRICS' label lists by the first test. */
const VOCAB: Record<keyof typeof METRICS, Record<string, readonly string[]>> = {
  actions: { action: TENDER_ACTIONS, outcome: ACTION_OUTCOMES },
  stepUpRequired: { action: STEP_UP_ACTIONS },
  loads: { resource: LOAD_RESOURCES, outcome: LOAD_OUTCOMES },
  loadDuration: { resource: LOAD_RESOURCES, outcome: LOAD_OUTCOMES },
  llmCalls: { operation: LLM_OPERATIONS, outcome: LOAD_OUTCOMES },
  llmCallDuration: { operation: LLM_OPERATIONS, outcome: LOAD_OUTCOMES },
}
type Contract = { name: string; labels: readonly string[]; vocab: Record<string, readonly string[]> }
const byName = new Map<string, Contract>(Object.entries(METRICS).map(([key, m]) => [m.name, { ...m, vocab: VOCAB[key as keyof typeof METRICS] }]))
const isHistogram = (name: string) => name.endsWith('_seconds')

/** The metric a series belongs to (histogram _bucket/_sum/_count stripped), if this remote defines it. */
function family(series: string) {
  const exact = byName.get(series)
  if (exact) return { metric: exact, suffix: '' }
  const m = /^(.+)_(bucket|sum|count)$/.exec(series)
  const base = m && byName.get(m[1]!)
  return base && isHistogram(base.name) ? { metric: base, suffix: m[2]! } : undefined
}

type Ref = { series: string; matchers: { label: string; op: string; value: string }[] }
/** Every `tender_management_tenders_…{matchers}` series reference (recording-rule names have a colon and are skipped). */
function references(expr: string): Ref[] {
  return [...expr.matchAll(new RegExp(`\\b(${PREFIX}_[a-z0-9_]+)\\b(?!:)(\\{([^}]*)\\})?`, 'g'))].map((m) => ({
    series: m[1]!,
    matchers: [...(m[3] ?? '').matchAll(/([a-z_]+)\s*(=~|!~|!=|=)\s*"((?:[^"\\]|\\.)*)"/g)].map((x) => ({ label: x[1]!, op: x[2]!, value: x[3]! })),
  }))
}

/** Problems with one expression: unknown metrics, foreign labels, values outside the vocabulary. */
function problemsIn(expr: string, where: string): string[] {
  const problems: string[] = []
  for (const ref of references(expr)) {
    const f = family(ref.series)
    if (!f) {
      problems.push(`${where}: ${ref.series} is not a metric this remote defines`)
      continue
    }
    const allowed = new Set([...CONST_LABELS, ...f.metric.labels, ...(f.suffix === 'bucket' ? ['le'] : [])])
    for (const { label, op, value } of ref.matchers) {
      if (!allowed.has(label)) problems.push(`${where}: ${f.metric.name} has no label ${label}`)
      if (value.includes('$') || label === 'le' || label === 'environment') continue
      if (label in IDENTITY) {
        if (value !== IDENTITY[label]) problems.push(`${where}: ${label}="${value}" is not this remote (${IDENTITY[label]})`)
        continue
      }
      const vocab = f.metric.vocab[label]
      if (!vocab) continue
      for (const v of op.endsWith('~') ? value.split('|') : [value]) {
        if (!vocab.includes(v)) problems.push(`${where}: ${f.metric.name}{${label}="${v}"} is outside ${label}'s values`)
      }
    }
  }
  return problems
}

interface Rule { record?: string; alert?: string; expr: string; for?: string; labels?: Record<string, string>; annotations?: Record<string, string> }
const ruleFiles = readdirSync(join(ROOT, 'monitoring/prometheus')).filter((f) => f.endsWith('.rules.yml'))
const groups = ruleFiles.flatMap((f) =>
  (parse(read(`monitoring/prometheus/${f}`)) as { groups: { name: string; rules: Rule[] }[] }).groups.map((g) => ({ ...g, file: f })),
)
const rules = groups.flatMap((g) => g.rules.map((r) => ({ ...r, where: `${g.file} ${r.record ?? r.alert}` })))
const recorded = new Set(rules.map((r) => r.record).filter(Boolean))
const alerts = rules.filter((r) => r.alert)

interface Slo { name: string; objective: number; sli: { events: { error_query: string; total_query: string } }; alerting: { name: string } }
const sloFile = parse(read('monitoring/slo/tenders.slo.yml')) as { version: string; service: string; labels: Record<string, string>; slos: Slo[] }

interface Dashboard { uid: string; panels: { title: string; targets?: { expr?: string }[] }[]; templating: { list: { name: string; type: string; query?: string | { query: string } }[] } }
const dashboards = readdirSync(join(ROOT, 'monitoring/grafana')).filter((f) => f.endsWith('.json'))
function dashboardQueries(file: string) {
  const d = JSON.parse(read(`monitoring/grafana/${file}`)) as Dashboard
  return [
    ...d.panels.flatMap((p) => (p.targets ?? []).filter((t) => t.expr).map((t) => ({ where: `${file} "${p.title}"`, expr: t.expr! }))),
    ...d.templating.list.filter((v) => v.type === 'query').map((v) => ({ where: `${file} $${v.name}`, expr: typeof v.query === 'string' ? v.query : v.query!.query })),
  ]
}

/** GitHub's heading anchors in docs/observability.md. */
const anchors = new Set(
  [...read('docs/observability.md').matchAll(/^#{2,4} (.+)$/gm)].map((m) =>
    m[1]!.trim().toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-'),
  ),
)

describe('the vocabulary this test checks against', () => {
  it('has exactly the labels each metric in METRICS declares', () => {
    for (const [key, m] of Object.entries(METRICS)) expect(Object.keys(VOCAB[key as keyof typeof METRICS]).sort(), m.name).toEqual([...m.labels].sort())
  })
})

describe('rules', () => {
  it('query only this remote\'s metrics, with their own labels and values', () => {
    expect(rules.flatMap((r) => problemsIn(r.expr, r.where))).toEqual([])
  })

  it('name recording rules level:metric:operations under this remote', () => {
    for (const r of rules.filter((x) => x.record)) expect(r.record, r.where).toMatch(new RegExp(`^${PREFIX}:[a-z0-9_]+:[a-z0-9_]+$`))
  })

  it('use only recording rules defined here', () => {
    const used = rules.flatMap((r) => [...r.expr.matchAll(new RegExp(`\\b(${PREFIX}:[a-z0-9_:]+)`, 'g'))].map((m) => ({ name: m[1]!, where: r.where })))
    expect(used.filter((u) => !recorded.has(u.name)).map((u) => `${u.where}: ${u.name}`)).toEqual([])
  })

  it('keep the identity labels through every aggregation, so dashboards and SLO tooling join', () => {
    for (const r of rules) {
      for (const by of r.expr.matchAll(/\bby\s*\(([^)]*)\)/g)) {
        const kept = by[1]!.split(',').map((s) => s.trim())
        for (const l of CONST_LABELS) expect(kept, `${r.where}: by (${by[1]})`).toContain(l)
      }
    }
  })

  it('give every alert a severity, a summary, a description and a runbook in docs/observability.md', () => {
    expect(alerts.length).toBeGreaterThan(0)
    for (const a of alerts) {
      expect(['critical', 'warning'], a.where).toContain(a.labels?.severity)
      expect(a.annotations?.summary, a.where).toBeTruthy()
      expect(a.annotations?.description, a.where).toBeTruthy()
      const anchor = /docs\/observability\.md#([a-z0-9-]+)$/.exec(a.annotations?.runbook_url ?? '')?.[1]
      expect(anchor, `${a.where} runbook_url`).toBe(a.alert!.toLowerCase())
      expect(anchors.has(anchor!), `${a.where}: docs/observability.md has no heading for #${anchor}`).toBe(true)
    }
  })
})

describe('SLOs', () => {
  const availability = sloFile.slos.find((s) => s.name === 'load-availability')!
  const latency = sloFile.slos.find((s) => s.name === 'load-latency')!

  it('are this remote\'s, in Sloth prometheus/v1', () => {
    expect(sloFile).toMatchObject({ version: 'prometheus/v1', service: 'tenders', labels: { domain: 'tender_management' } })
    expect(sloFile.slos.map((s) => s.name).sort()).toEqual(['ai-call-availability', 'load-availability', 'load-latency'])
  })

  it('query only this remote\'s metrics, with their own labels and values', () => {
    const problems = sloFile.slos.flatMap((s) => [
      ...problemsIn(s.sli.events.error_query, `slo ${s.name} error_query`),
      ...problemsIn(s.sli.events.total_query, `slo ${s.name} total_query`),
    ])
    expect(problems).toEqual([])
  })

  it('set the thresholds the hand-written alerts enforce', () => {
    const budget = Number((1 - availability.objective / 100).toFixed(6))
    const fast = alerts.find((a) => a.alert === 'TenderLoadErrorBudgetBurnFast')!
    const slow = alerts.find((a) => a.alert === 'TenderLoadErrorBudgetBurnSlow')!
    expect(fast.expr).toContain(`(14.4 * ${budget})`)
    expect(slow.expr).toContain(`(6 * ${budget})`)
    expect(availability.alerting.name).toBe('TenderLoadErrorBudgetBurn')

    const ai = sloFile.slos.find((s) => s.name === 'ai-call-availability')!
    const aiBudget = Number((1 - ai.objective / 100).toFixed(6))
    expect(alerts.find((a) => a.alert === 'TenderAiCallErrorBudgetBurnFast')!.expr).toContain(`(14.4 * ${aiBudget})`)
    expect(alerts.find((a) => a.alert === 'TenderAiCallErrorBudgetBurnSlow')!.expr).toContain(`(6 * ${aiBudget})`)
    expect(ai.alerting.name).toBe('TenderAiCallErrorBudgetBurn')

    const slowLoads = alerts.find((a) => a.alert === latency.alerting.name)!
    expect(slowLoads.expr).toContain('load_slow_ratio')
    expect(latency.objective).toBe(95)
    const slowRule = rules.find((r) => r.record === `${PREFIX}:load_slow_ratio:rate1h`)!
    for (const q of [slowRule.expr, latency.sli.events.error_query]) expect(q).toContain('le=~"2(\\\\.0)?"')
  })
})

describe('dashboards', () => {
  it.each(dashboards)('%s queries only this remote\'s metrics, with their own labels and values', (file) => {
    const queries = dashboardQueries(file)
    expect(queries.length).toBeGreaterThan(0)
    expect(queries.flatMap((q) => problemsIn(q.expr, q.where))).toEqual([])
  })

  it('show every metric this remote defines', () => {
    const used = new Set(dashboards.flatMap((f) => dashboardQueries(f).flatMap((q) => references(q.expr).map((r) => family(r.series)?.metric.name))))
    expect(Object.values(METRICS).map((m) => m.name).filter((n) => !used.has(n))).toEqual([])
  })
})
