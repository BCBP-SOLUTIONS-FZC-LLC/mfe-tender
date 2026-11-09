import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ComponentType, ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { InvalidMetricError } from '@bcbp-solutions-fzc-llc/frontend-sdk/metrics'
import { renderMetricInventory } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from '../../../App'
import {
  ACTION_OUTCOMES,
  METRICS,
  STEP_UP_ACTIONS,
  TENDER_ACTIONS,
  defineTenderMetrics,
  recordAction,
  recordStepUpRequired,
} from '../../../metrics'
import { loadShellManifest, startPlatform } from '../../fixtures/platform'

// The registry the SDK validates against (a generated copy of platform-gincommon's).
const REGISTRY = JSON.parse(
  readFileSync(resolve('node_modules/@bcbp-solutions-fzc-llc/frontend-sdk/contracts/metric-registry.json'), 'utf8'),
) as {
  constLabels: string[]
  prohibitedLabels: string[]
  prohibitedLabelSuffixes: string[]
  labels: Record<string, { values?: string[] }>
  metrics: { name: string }[]
  legacyNames: string[]
}

const PREFIX = 'tender_management_tenders_'

type Sample = { name: string; labels: Record<string, string> }

function parseInventory(text: string): { types: Map<string, string>; samples: Sample[] } {
  const types = new Map<string, string>()
  const samples: Sample[] = []
  for (const line of text.split('\n')) {
    const type = /^# TYPE (\S+) (\S+)$/.exec(line)
    if (type) types.set(type[1]!, type[2]!)
    const sample = /^([a-z_][a-z0-9_]*)\{(.*)\} \S+$/.exec(line)
    if (!sample) continue
    const labels: Record<string, string> = {}
    for (const m of sample[2]!.matchAll(/([a-z_][a-z0-9_]*)="((?:[^"\\]|\\.)*)"/g)) labels[m[1]!] = m[2]!
    samples.push({ name: sample[1]!, labels })
  }
  return { types, samples }
}

function recordEverything() {
  for (const action of TENDER_ACTIONS) for (const outcome of ACTION_OUTCOMES) recordAction(action, outcome)
  for (const action of STEP_UP_ACTIONS) recordStepUpRequired(action)
}

describe('tender metrics (Enterprise Platform Observability Standard, Tier 3)', () => {
  it('pass the standard: namespace, suffixes, required labels, label vocabulary', async () => {
    await loadShellManifest()
    expect(() => defineTenderMetrics()).not.toThrow()
    recordEverything()
    const inventory = renderMetricInventory()
    // CI pipes this file to platform-gincommon's `metricslint check -strict`.
    if (process.env.METRICS_INVENTORY_FILE) writeFileSync(process.env.METRICS_INVENTORY_FILE, inventory)

    const { types, samples } = parseInventory(inventory)
    const declared = Object.values(METRICS)
    expect([...types.keys()].sort()).toEqual(declared.map((m) => m.name).sort())

    const registryNames = new Set([...REGISTRY.metrics.map((m) => m.name), ...REGISTRY.legacyNames])
    for (const [name, type] of types) {
      expect(name.startsWith(PREFIX), name).toBe(true)
      expect(name.startsWith('platform_'), name).toBe(false)
      expect(registryNames.has(name), name).toBe(false)
      if (type === 'counter') expect(name.endsWith('_total'), name).toBe(true)
      if (type === 'histogram') expect(name.endsWith('_seconds'), name).toBe(true)
    }

    for (const { name, labels } of samples) {
      expect(labels).toMatchObject({ domain: 'tender_management', service: 'tenders', environment: 'test' })
      const family = declared.find((m) => name === m.name || name.startsWith(`${m.name}_`))!
      const allowed = new Set<string>([...REGISTRY.constLabels, ...family.labels, 'le'])
      for (const [key, value] of Object.entries(labels)) {
        expect(allowed.has(key), `${name}: label ${key}`).toBe(true)
        expect(REGISTRY.prohibitedLabels.includes(key), `${name}: label ${key}`).toBe(false)
        expect(REGISTRY.prohibitedLabelSuffixes.some((s) => key.endsWith(s)), `${name}: label ${key}`).toBe(false)
        const vocabulary = REGISTRY.labels[key]?.values
        if (vocabulary && !REGISTRY.constLabels.includes(key)) expect(vocabulary, `${name}: ${key}="${value}"`).toContain(value)
      }
    }
    expect(samples.filter((s) => s.name === METRICS.actions.name)).toHaveLength(TENDER_ACTIONS.length * ACTION_OUTCOMES.length)
    expect(samples.filter((s) => s.name === METRICS.stepUpRequired.name)).toHaveLength(STEP_UP_ACTIONS.length)
  })

  it('are refused under any owning domain but tender_management', async () => {
    await loadShellManifest('portal')
    expect(() => defineTenderMetrics()).toThrow(InvalidMetricError)
  })

  it('record nothing, and log once, when the shell has not listed this remote', async () => {
    const { logs } = startPlatform()
    recordAction('intake_accept', 'success')
    recordAction('intake_reject', 'success')
    expect(renderMetricInventory()).toBe('')
    await vi.waitFor(() => expect(logs.filter((l) => l.body === 'tender metrics disabled')).toHaveLength(1))
  })
})

describe('tender metrics from the UI', () => {
  function renderAt(path: string, Wrapper?: ComponentType<{ children: ReactNode }>) {
    const tree = (
      <MemoryRouter basename="/t/demo" initialEntries={[path]}>
        <Routes>
          <Route path="/tenders/*" element={<App userLabel="Ada" />} />
        </Routes>
      </MemoryRouter>
    )
    render(Wrapper ? <Wrapper>{tree}</Wrapper> : tree)
  }

  it('counts an intake accept and a refused reject', async () => {
    await loadShellManifest()
    renderAt('/t/demo/tenders/intake')
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }))
    const inventory = renderMetricInventory()
    expect(inventory).toMatch(/tender_management_tenders_actions_total\{action="intake_accept",.*outcome="success"/)
    expect(inventory).toMatch(/tender_management_tenders_actions_total\{action="intake_reject",.*outcome="failure"/)
  })

  it('counts a bid decision held back for MFA', async () => {
    const { Wrapper } = startPlatform({
      user: { sub: 'u-1', email: 'ada@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 },
      context: { mfaFreshnessSeconds: 300 },
    })
    await loadShellManifest()
    renderAt('/t/demo/tenders/tnd-1001/risk', Wrapper)
    fireEvent.click(await screen.findByRole('button', { name: 'Submit Decision' }))
    expect(renderMetricInventory()).toMatch(/tender_management_tenders_step_up_required_total\{action="bid_decision"/)
    expect(renderMetricInventory()).not.toMatch(/tender_management_tenders_actions_total\{action="bid_decision"/)
  })
})
