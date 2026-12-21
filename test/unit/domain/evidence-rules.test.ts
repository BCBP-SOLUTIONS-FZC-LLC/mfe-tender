import { describe, expect, it } from 'vitest'
import type { DeliverableItem, KtiField } from '../../../src/domain/entities/tender'
import type { ExtractionResult } from '../../../src/domain/entities/llm'
import { LIVE_RUN_WINDOW_MS, canGenerateWhole, describeMarkers, isRunLive, markerDetails, markerNotice, parseGenerationState, parseTier, rollUpTier } from '../../../src/domain/rules/evidence-rules'
import { planGeneration, planKtiAcceptSuggestion, planKtiSuggestions } from '../../../src/domain/rules/tender-rules'

describe('evidence tiers', () => {
  it('reads a tier, and anything unknown is Not graded, never a good one', () => {
    for (const tier of ['NOT_COMPUTED', 'INSUFFICIENT', 'PARTIAL', 'SUPPORTED'] as const) expect(parseTier(tier)).toBe(tier)
    for (const odd of [undefined, null, '', 'supported', 'GREAT', 7]) expect(parseTier(odd)).toBe('NOT_COMPUTED')
  })

  it('rolls up to the lowest section and names it', () => {
    expect(rollUpTier([{ title: '1.1 Summary', tier: 'SUPPORTED' }, { title: '3.2 Method', tier: 'INSUFFICIENT' }, { title: '4 Price', tier: 'PARTIAL' }])).toEqual({ tier: 'INSUFFICIENT', from: '3.2 Method' })
    expect(rollUpTier([{ title: 'a', tier: 'PARTIAL' }, { title: 'b', tier: 'SUPPORTED' }])).toEqual({ tier: 'PARTIAL', from: 'a' })
    expect(rollUpTier([{ title: 'a', tier: 'SUPPORTED' }])).toEqual({ tier: 'SUPPORTED', from: 'a' })
  })

  it('makes any NOT_COMPUTED section the whole roll-up, even beside an insufficient one', () => {
    expect(rollUpTier([{ title: 'a', tier: 'INSUFFICIENT' }, { title: 'b', tier: 'NOT_COMPUTED' }, { title: 'c', tier: 'SUPPORTED' }])).toEqual({ tier: 'NOT_COMPUTED', from: 'b' })
  })

  it('has nothing to roll up: Not graded, with no section to name', () => {
    expect(rollUpTier([])).toEqual({ tier: 'NOT_COMPUTED' })
  })
})

describe('degradation markers', () => {
  it.each([
    [{ stage: 'embed', fallback: 'lexical_only' }, 'lexical_only'],
    [{ stage: 'dense_search', fallback: 'lexical_only' }, 'lexical_only'],
    [{ stage: 'lexical_search', fallback: 'dense_only' }, 'dense_only'],
    [{ stage: 'rerank', fallback: 'fused_order' }, 'fused_order'],
    [{ stage: 'refine', fallback: 'raw_query' }, 'raw_query'],
    [{ stage: 'refine_instruction', fallback: 'raw_instruction' }, 'raw_instruction'],
    [{ stage: 'pack', fallback: 'platform_default' }, 'platform_default'],
    [{ stage: 'draft', fallback: 'text_as_received', reason: 'truncated' }, 'truncated'],
    [{ stage: 'draft', fallback: 'text_as_received', reason: 'quota_refused' }, 'other'],
    [{ stage: 'new_stage', fallback: 'new_fallback' }, 'other'],
  ])('words %j as %s', (marker, notice) => {
    expect(markerNotice(marker)).toBe(notice)
  })

  it('keeps stage, fallback and reason for Copy details', () => {
    const markers = [{ stage: 'rerank', fallback: 'fused_order' }, { stage: 'draft', fallback: 'text_as_received', reason: 'truncated' }]
    expect(markerDetails(markers)).toBe('rerank / fused_order; draft / text_as_received / truncated')
    expect(describeMarkers(markers)).toEqual({ notices: ['fused_order', 'truncated'], details: markerDetails(markers) })
  })
})

describe('eligibility and generation state', () => {
  it('offers whole-Deliverable generation only for GENERATABLE', () => {
    expect(canGenerateWhole('GENERATABLE')).toBe(true)
    expect(canGenerateWhole('PARTIALLY_GENERATABLE')).toBe(false)
    expect(canGenerateWhole('NOT_GENERATABLE')).toBe(false)
  })

  it('reads a generation state, and an unknown one is pending, never done', () => {
    expect(parseGenerationState('gap')).toBe('gap')
    expect(parseGenerationState('complete')).toBe('complete')
    expect(parseGenerationState('weird')).toBe('pending')
  })
})

describe('re-extraction suggestions', () => {
  const field = (id: string, value: string, over: Partial<KtiField> = {}): KtiField => ({ id, group: 'Commercial terms', label: id, value, outcome: 'Found', translated: false, ...over })
  const result = (fields: ExtractionResult['fields'], over: Partial<ExtractionResult> = {}): ExtractionResult => ({
    artefactId: 'a', generationId: 'g', schemaVersion: 's', fields, tier: 'PARTIAL', markers: [], reduced: false, refused: false,
    eligibility: { state: 'GENERATABLE', requestedMode: 'assistance', effectiveMode: 'assistance', clamped: false },
    ...over,
  })

  it('proposes a changed value beside the current one and never replaces it', () => {
    const out = planKtiSuggestions([field('a', 'old', { reextractQueued: true }), field('b', 'same'), field('c', 'x')], result({ a: { value: ' new ' }, b: { value: 'same' }, c: { value: 7 }, zzz: { value: 'unknown field' } }))
    expect(out[0]).toMatchObject({ value: 'old', reextractQueued: false, suggestion: { value: 'new', evidenceTier: 'PARTIAL' } })
    expect(out[1]!.suggestion).toBeUndefined()
    expect(out[2]!.suggestion).toBeUndefined()
  })

  it('proposes nothing from a refusal', () => {
    const fields = [field('a', 'old')]
    expect(planKtiSuggestions(fields, result({ a: { value: 'new' } }, { refused: true }))).toEqual(fields)
  })

  it('applies a suggestion only when a person accepts it, with their name on the correction', () => {
    const f = field('a', 'old', { outcome: 'Not found', suggestion: { value: 'new', evidenceTier: 'SUPPORTED' } })
    expect(planKtiAcceptSuggestion(f, 'Ada')).toEqual({ value: 'new', outcome: 'Found', evidenceTier: 'SUPPORTED', correctedBy: 'Ada', suggestion: undefined })
    expect(planKtiAcceptSuggestion(field('a', 'old'), 'Ada')).toBeUndefined()
  })
})

describe('starting a generation', () => {
  const deliverable = (over: Partial<DeliverableItem> = {}): DeliverableItem => ({
    id: 'del-1', name: 'Technical Proposal', stageName: 'Drafting', department: 'T', contributingDepartments: [], tiers: [], sectionComplete: 0, sectionCount: 3, progress: 0,
    comments: 0, owedCorrections: 0, dependencies: [], eligibility: 'GENERATABLE', capability: 'technical-proposal',
    sections: [
      { ref: 'a', type: 'method', title: 'A', tier: 'SUPPORTED', reviewState: 'Draft' },
      { ref: 'b', type: 'method', title: 'B', tier: 'SUPPORTED', reviewState: 'Draft' },
      { ref: 'c', type: 'price', title: 'C', tier: 'SUPPORTED', reviewState: 'Draft' },
    ],
    ...over,
  })
  const base = { tenderId: 'tnd-1', me: 'u-1', reviewers: ['u-2', 'u-1'], idempotencyKey: 'k-1', now: 10_000_000 }

  it('sends the Deliverable\'s capability, once per section type, to the user and the reviewers named', () => {
    expect(planGeneration({ deliverable: deliverable(), ...base })).toEqual({
      ok: true,
      sectionTypes: ['method', 'price'],
      request: { tenderId: 'tnd-1', capability: 'technical-proposal', targetRef: 'del-1', requestedMode: 'automation', recipients: [{ kind: 'user', id: 'u-1' }, { kind: 'user', id: 'u-2' }], idempotencyKey: 'k-1' },
    })
  })

  it('keeps at most 50 recipients', () => {
    const planned = planGeneration({ deliverable: deliverable(), ...base, reviewers: Array.from({ length: 80 }, (_, i) => `r-${i}`) })
    expect(planned.ok && planned.request.recipients).toHaveLength(50)
  })

  it('refuses a Deliverable that is not GENERATABLE, or already has a run', () => {
    expect(planGeneration({ deliverable: deliverable({ eligibility: 'PARTIALLY_GENERATABLE' }), ...base })).toEqual({ ok: false, failure: 'not-generatable' })
    expect(planGeneration({ deliverable: deliverable({ eligibility: 'NOT_GENERATABLE' }), ...base })).toEqual({ ok: false, failure: 'not-generatable' })
    expect(planGeneration({ deliverable: deliverable({ liveRun: { generationId: 'g' } }), ...base })).toEqual({ ok: false, failure: 'run-live' })
    expect(planGeneration({ deliverable: deliverable({ liveRun: { generationId: 'g', startedAt: base.now - 1000 } }), ...base })).toEqual({ ok: false, failure: 'run-live' })
  })

  it('starts again when the recorded run is older than the window', () => {
    const planned = planGeneration({ deliverable: deliverable({ liveRun: { generationId: 'g', startedAt: 0 } }), ...base, now: LIVE_RUN_WINDOW_MS + 1 })
    expect(planned.ok).toBe(true)
  })
})

describe('recipients', () => {
  it('refuses to start for nobody, instead of sending an empty id', () => {
    const del = { id: 'd', name: 'n', stageName: 's', department: 'x', contributingDepartments: [], tiers: [], sectionComplete: 0, sectionCount: 0, progress: 0, comments: 0, owedCorrections: 0, dependencies: [], eligibility: 'GENERATABLE' as const, capability: 'c', sections: [] }
    const planned = planGeneration({ deliverable: del, tenderId: 't', me: '', reviewers: [], idempotencyKey: 'k', now: 0 })
    expect(planned).toEqual({ ok: false, failure: 'no-recipient' })
  })
})

describe('a recorded run', () => {
  it('is live until the window passes, and one with no start time is live', () => {
    expect(isRunLive(undefined, 5)).toBe(false)
    expect(isRunLive({}, 5)).toBe(true)
    expect(isRunLive({ startedAt: 1000 }, 1000 + LIVE_RUN_WINDOW_MS - 1)).toBe(true)
    expect(isRunLive({ startedAt: 1000 }, 1000 + LIVE_RUN_WINDOW_MS)).toBe(false)
  })
})
