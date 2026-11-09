#!/usr/bin/env node
// The Enterprise Platform Observability Standard, checked in-repo for this remote's metrics
// (docs/observability.md). The rules are not restated here: each metric src/ creates is created
// once more with the SDK's own meters, and whatever InvalidMetricError the SDK throws (namespace,
// suffix, registry, prohibited_label, required_labels, label_vocabulary) fails the build. The
// registry is the SDK's (platform-gincommon obsregistry). This script only adds what the SDK cannot see:
//
// - metrics created outside the SDK (OpenTelemetry metrics API, prom-client), which would bypass
//   both the rules and the centrally injected domain / service / environment labels;
// - metric names and label lists that are not literals (they could not be checked);
// - metrics missing from docs/observability.md § Metric inventory.
//
// The names are `<ownerDomain>_<APP_ID>_*`. That identity is the shell manifest's, read from
// docs/observability.md (`domain`) and src/infrastructure/configuration/messages.ts (`APP_ID`),
// not the standalone page identity (portal / mfe-tender), which records none of these.
// validate-metrics.yml still runs platform-gincommon's metricslint on the rendered inventory.
//
//   node .github/scripts/metrics-check.mjs        (npm run metrics-check)
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { initializeCore } from '@bcbp-solutions-fzc-llc/frontend-sdk/core'
import { getDomainMeter, getServiceMeter, InvalidMetricError } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'

const stringsIn = (list) => [...list.matchAll(/['"`]([^'"`]*)['"`]/g)].map((m) => m[1])

/** `METRICS` entries whose name and labels are literals: key → { name, labels }. */
function metricsTable(source) {
  const table = new Map()
  const block = /export const METRICS\s*=\s*\{([\s\S]*?)\n\}/.exec(source)
  if (!block) return table
  for (const entry of block[1].matchAll(/(\w+):\s*\{([\s\S]*?)\n {2}\}/g)) {
    const name = /name:\s*(['"`])([^'"`]+)\1/.exec(entry[2])
    const labels = /labels:\s*\[([^\]]*)\]/.exec(entry[2])
    if (name && labels) table.set(entry[1], { name: name[2], labels: stringsIn(labels[1]) })
  }
  return table
}

/**
 * Every metric the source creates through the SDK meters, `{ tier: 'domain' | 'service', type,
 * name, labels, line }`, and the problems with how it creates them. A call may pass a string
 * literal or `METRICS.<key>.name` when that entry's name and labels are literals.
 */
export function findMetrics(source) {
  const metrics = []
  const problems = []
  const table = metricsTable(source)
  const lineOf = (i) => source.slice(0, i).split('\n').length
  if (/from\s+['"]prom-client['"]/.test(source)) problems.push({ line: lineOf(source.search(/prom-client/)), message: 'prom-client: create metrics with the SDK meters (/metrics)' })
  for (const m of source.matchAll(/\bmetrics\s*\.\s*getMeter\s*\(|\.\s*create(Counter|Histogram|UpDownCounter|Gauge|ObservableGauge|ObservableCounter)\s*\(/g)) {
    problems.push({ line: lineOf(m.index), message: 'OpenTelemetry metrics API: create metrics with the SDK meters (getDomainMeter / getServiceMeter), which apply the standard and inject domain, service and environment' })
  }
  const meters = new Map()
  for (const m of source.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*get(Domain|Service)Meter\s*\(/g)) meters.set(m[1], m[2].toLowerCase())
  for (const m of source.matchAll(/(?:\b(\w+)|get(Domain|Service)Meter\s*\([^)]*\))\s*\.\s*(counter|histogram)\s*\(/g)) {
    const tier = m[2] ? m[2].toLowerCase() : meters.get(m[1])
    if (!tier) continue
    const args = source.slice(m.index + m[0].length)
    const literal = /^\s*(['"`])([^'"`$]*)\1/.exec(args)
    if (literal) {
      let labels = []
      if (tier === 'service') {
        const list = /^\s*,\s*(['"`])(?:[^'"`\\]|\\.)*\1\s*,\s*\[([^\]]*)\]/.exec(args.slice(literal[0].length))
        if (!list) problems.push({ line: lineOf(m.index), message: `${literal[2]}: the label list must be an array literal, so it can be checked` })
        else labels = stringsIn(list[2])
      }
      metrics.push({ tier, type: m[3], name: literal[2], labels, line: lineOf(m.index) })
      continue
    }
    const ref = /^\s*METRICS\.(\w+)\.name\b/.exec(args)
    const entry = ref ? table.get(ref[1]) : undefined
    if (!entry) {
      problems.push({ line: lineOf(m.index), message: `${m[3]}(): the metric name must be a string literal, or METRICS.<key>.name whose name and labels are literals` })
      continue
    }
    if (!new RegExp(`METRICS\\.${ref[1]}\\.labels\\b`).test(args.slice(ref[0].length, ref[0].length + 160))) {
      problems.push({ line: lineOf(m.index), message: `${entry.name}: pass METRICS.${ref[1]}.labels so the label list stays the literal on the contract` })
    }
    metrics.push({ tier, type: m[3], name: entry.name, labels: entry.labels, line: lineOf(m.index) })
  }
  return { metrics, problems }
}

/**
 * Creates `metric` with the SDK's meter for its tier; returns the SDK's verdict (empty when the SDK
 * accepts it). The identity must already be set with `useIdentity`.
 */
export function sdkVerdict(metric) {
  try {
    if (metric.tier === 'domain') getDomainMeter()[metric.type](metric.name)
    else getServiceMeter()[metric.type](metric.name, `checked by metrics-check: ${metric.name}`, metric.labels)
    return []
  } catch (e) {
    if (e instanceof InvalidMetricError) return [`${e.rule}: ${e.message}`]
    throw e
  }
}

/** Sets the identity the SDK checks Tier 2 domains and Tier 3 prefixes against. */
export function useIdentity({ domain, service }) {
  initializeCore({ serviceName: service, domain, environment: 'test' })
}

/** The metric names docs/observability.md lists in its inventory (first column, in backticks). */
export function inventoryNames(markdown) {
  const section = markdown.split(/^## /m).find((s) => s.startsWith('Inventory') || s.startsWith('Metric inventory')) ?? ''
  // The label-vocabulary table sits under a ### heading and its first cells are label names, not metrics.
  const body = section.split(/^### /m)[0]
  return new Set([...body.matchAll(/^\|\s*`([a-z0-9_]+)`\s*\|/gm)].map((m) => m[1]))
}

/**
 * This remote's metric identity: `APP_ID` from messages.ts and the `domain` row of
 * docs/observability.md. One source each, so the check cannot drift from the catalog and the doc.
 */
export function remoteIdentity(messagesSource, observability) {
  const service = /export const APP_ID = '([^']+)'/.exec(messagesSource)?.[1]
  const domain = /\| `domain` \| `([a-z0-9_]+)` \|/.exec(observability)?.[1]
  if (!service || !domain) throw new Error('metrics-check: APP_ID or the observability domain row was not found')
  return { service, domain }
}

/** Runs every check over `files` ([{ path, source }]); returns the failure lines. */
export function check({ files, inventory }) {
  const failures = []
  for (const { path, source } of files) {
    const { metrics, problems } = findMetrics(source)
    for (const p of problems) failures.push(`${path}:${p.line}: ${p.message}`)
    for (const m of metrics) {
      for (const p of sdkVerdict(m)) failures.push(`${path}:${m.line}: ${p}`)
      if (!inventory.has(m.name)) failures.push(`${path}:${m.line}: "${m.name}" is not in docs/observability.md § Metric inventory`)
    }
  }
  return failures
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) {
      if (e.name === 'tests' && dir.endsWith(`${sep}src`)) return []
      return walk(join(dir, e.name))
    }
    return /\.(ts|tsx|js|mjs)$/.test(e.name) ? [join(dir, e.name)] : []
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd()
  const identity = remoteIdentity(
    readFileSync(join(root, 'src/infrastructure/configuration/messages.ts'), 'utf8'),
    readFileSync(join(root, 'docs/observability.md'), 'utf8'),
  )
  useIdentity(identity)
  const inventory = inventoryNames(readFileSync(join(root, 'docs/observability.md'), 'utf8'))
  const files = walk(join(root, 'src')).map((p) => ({ path: relative(root, p), source: readFileSync(p, 'utf8') }))
  const failures = check({ files, inventory })
  const created = files.flatMap((f) => findMetrics(f.source).metrics)
  for (const f of failures) console.log(`::error title=Observability standard::${f}`)
  console.log(
    `${failures.length ? '✗' : '✓'} metrics: ${created.length} created in src/ (${identity.domain}/${identity.service}), checked with the SDK's meters; inventory ${inventory.size} listed`,
  )
  process.exit(failures.length ? 1 : 0)
}
