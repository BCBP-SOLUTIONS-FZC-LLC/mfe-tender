import { describe, expect, it } from 'vitest'
import { toCollectionGrants, toCollections, toEligibility, toExtraction, toGapReport, toGenerationHandle, toRequiredInputCheck, toRoleProposal } from '../../../src/infrastructure/api/rg-mappers'
import { MappingError } from '../../../src/infrastructure/api/readers'

const elig = { state: 'GENERATABLE', requested_mode: 'automation', effective_mode: 'assistance', clamped: true, clamp_reason: 'plan' }

describe('R&G mappers', () => {
  it('reads eligibility, with the clamp reason only when given', () => {
    expect(toEligibility(elig)).toEqual({ state: 'GENERATABLE', requestedMode: 'automation', effectiveMode: 'assistance', clamped: true, clampReason: 'plan' })
    expect(toEligibility({ ...elig, clamp_reason: undefined, clamped: false })).not.toHaveProperty('clampReason')
  })

  it.each([
    [{ ...elig, state: 'MAYBE' }],
    [{ ...elig, requested_mode: 'manual' }],
    [{ ...elig, effective_mode: 1 }],
    [{ ...elig, clamped: 'yes' }],
    ['not an object'],
  ])('refuses eligibility %j', (bad) => {
    expect(() => toEligibility(bad)).toThrow(MappingError)
  })

  it('reads a gap report, treating missing lists as empty and refusing a non-string entry', () => {
    expect(toGapReport({ blocking: false }, 'p')).toEqual({ missingRoles: [], unresolvedEntities: [], emptyCollections: [], blocking: false })
    expect(toGapReport({ missing_roles: ['a'], unresolved_entities: ['b'], empty_collections: ['c'], blocking: true }, 'p')).toMatchObject({ missingRoles: ['a'], blocking: true })
    expect(() => toGapReport({ missing_roles: [1], blocking: true }, 'p')).toThrow(MappingError)
    expect(() => toGapReport({ blocking: 'x' }, 'p')).toThrow(MappingError)
  })

  it('reads a required-input check and refuses one without a profile version', () => {
    const ok = toRequiredInputCheck({ profile_version: 'v1', per_section: { method: { blocking: true } } })
    expect(ok.perSection['method']!.blocking).toBe(true)
    expect(() => toRequiredInputCheck({ per_section: {} })).toThrow(MappingError)
    expect(() => toRequiredInputCheck({ profile_version: 'v' })).toThrow(MappingError)
  })

  it('reads a role proposal and refuses a non-numeric confidence', () => {
    const base = { proposed_role: 'R', confidence: 0.9, alternatives: [{ role: 'S', confidence: 0.1 }], taxonomy_version: 't' }
    expect(toRoleProposal(base)).toEqual({ role: 'R', confidence: 0.9, alternatives: [{ role: 'S', confidence: 0.1 }], taxonomyVersion: 't' })
    expect(() => toRoleProposal({ ...base, confidence: '0.9' })).toThrow(MappingError)
    expect(() => toRoleProposal({ ...base, alternatives: [{ role: 'S', confidence: 'x' }] })).toThrow(MappingError)
    expect(() => toRoleProposal({ ...base, alternatives: [1] })).toThrow(MappingError)
  })

  it('reads an extraction: 206 is reduced, a refusal is refused, markers keep stage, fallback and reason', () => {
    const body = {
      artefact_id: 'a', artefact_version_id: 'av', generation_id: 'g', schema_version: 's', fields: { f: { value: 'x' } }, evidence_tier: 'SUPPORTED', eligibility: elig,
      degradation_markers: [{ stage: 'rerank', applied_fallback: 'fused_order' }, { applied_fallback: 'text_as_received', reason: 'truncated' }, {}],
    }
    const full = toExtraction(body, 200)
    expect(full).toMatchObject({ artefactVersionId: 'av', tier: 'SUPPORTED', reduced: false, refused: false })
    expect(full.markers).toEqual([{ stage: 'rerank', fallback: 'fused_order' }, { stage: '', fallback: 'text_as_received', reason: 'truncated' }, { stage: '', fallback: '' }])
    const partial = toExtraction({ ...body, artefact_version_id: undefined, evidence_tier: 'bogus', refusal: { code: 'x' } }, 206)
    expect(partial).toMatchObject({ reduced: true, refused: true, tier: 'NOT_COMPUTED' })
    expect(partial).not.toHaveProperty('artefactVersionId')
    expect(() => toExtraction({ ...body, artefact_id: undefined }, 200)).toThrow(MappingError)
    expect(() => toExtraction({ ...body, fields: { f: 1 } }, 200)).toThrow(MappingError)
  })

  it('reads a generation handle: 200 is a replay', () => {
    const body = { generation_id: 'g', artefact_id: 'a', status: 'queued', eligibility: elig }
    expect(toGenerationHandle(body, 202).replay).toBe(false)
    expect(toGenerationHandle(body, 200).replay).toBe(true)
    expect(() => toGenerationHandle({ ...body, status: undefined }, 202)).toThrow(MappingError)
  })

  it('reads collections, with an empty tender id when none is given', () => {
    const out = toCollections({ limit: 500, collections: [{ id: 'c', status: 'active', restricted: true }, { id: 'd', tender_id: 't', status: 'frozen', restricted: false }] })
    expect(out.count).toBe(500)
    expect(out.collections.map((c) => c.tenderId)).toEqual(['', 't'])
    expect(() => toCollections({ limit: 1, collections: [{ id: 'c' }] })).toThrow(MappingError)
  })

  it('reads grants with their freshness, an expiry only when given, and a missing as_of', () => {
    const entry = { subject_type: 'user', subject_id: 'u', level: 'read', source: 's', projected_at: 'now' }
    const out = toCollectionGrants({ projection_freshness: { as_of: '2026-12-21T00:00:00Z', bound_seconds: 60 }, entries: [entry, { ...entry, expires_at: 'later' }] })
    expect(out.asOf).toBe('2026-12-21T00:00:00Z')
    expect(out.entries[0]).not.toHaveProperty('expiresAt')
    expect(out.entries[1]!.expiresAt).toBe('later')
    expect(toCollectionGrants({ projection_freshness: { bound_seconds: 5 }, entries: [] }).asOf).toBeUndefined()
    expect(() => toCollectionGrants({ projection_freshness: { bound_seconds: 5 }, entries: [{}] })).toThrow(MappingError)
  })
})
