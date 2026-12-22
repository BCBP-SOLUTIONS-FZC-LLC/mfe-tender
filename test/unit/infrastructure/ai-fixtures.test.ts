// The fixtures hold one example of every state the LLM screens can show, so each can be seen in `npm run dev` and tested.
import { describe, expect, it } from 'vitest'
import { describeIngestion } from '../../../src/domain/rules/ingestion-rules'
import { getTenderDetail, MOCK_DELIVERABLES, MOCK_DOCUMENTS, MOCK_GAPS, MOCK_KTI_FIELDS } from '../../../src/infrastructure/api/tender-fixtures'

describe('AI fixtures: documents', () => {
  const ingestion = MOCK_DOCUMENTS.flatMap((d) => (d.ingestion ? [d.ingestion] : []))

  it('has a document in every Ingestion state', () => {
    expect(new Set(ingestion.map((i) => i.state))).toEqual(new Set(['received', 'parsing', 'indexed', 'superseded', 'quarantined', 'purged']))
  })

  it('has each hold, a partly read document, and every quarantine reason and stage-failure cause', () => {
    expect(new Set(ingestion.flatMap((i) => (i.holdReason ? [i.holdReason] : [])))).toEqual(new Set(['rg_unavailable', 'collection_frozen', 'key_access_denied']))
    expect(ingestion.some((i) => (i.pagesNeedsReview ?? 0) > 0)).toBe(true)
    const reasons = ingestion.flatMap((i) => (i.quarantine ? [i.quarantine.reason] : []))
    for (const reason of ['unsupported_format', 'size_exceeded', 'out_of_taxonomy', 'empty_extraction', 'parse_timeout', 'store_failure', 'collection_contract_violation', 'collection_purging', 'input_contract_violation', 'limit_exceeded', 'stage_failure']) {
      expect(reasons, reason).toContain(reason)
    }
    const causes = ingestion.flatMap((i) => (i.quarantine?.reason === 'stage_failure' && i.quarantine.cause ? [i.quarantine.cause] : []))
    for (const cause of ['password_protected', 'corrupt_file', 'source_unavailable', 'source_decrypt_failed', 'hold_timeout', 'stage_timeout', 'dlq_drained', 'unclassified']) {
      expect(causes, cause).toContain(cause)
    }
  })

  it('words every known reason and cause, and falls back to contact support for one from a newer Ingestion', () => {
    const notices = MOCK_DOCUMENTS.flatMap((d) => (d.ingestion?.quarantine ? [[d.name, describeIngestion(d.ingestion).notice] as const] : []))
    expect(notices.filter(([, notice]) => notice === 'unknown').map(([name]) => name).sort()).toEqual(['New-cause.pdf', 'Unknown-reason.pdf'])
  })

  it('has unique ids', () => {
    expect(new Set(MOCK_DOCUMENTS.map((d) => d.id)).size).toBe(MOCK_DOCUMENTS.length)
  })
})

describe('AI fixtures: evidence', () => {
  it('has every evidence tier on the key information and on the recommendations', () => {
    expect(new Set(MOCK_KTI_FIELDS.flatMap((f) => (f.evidenceTier ? [f.evidenceTier] : [])))).toEqual(new Set(['SUPPORTED', 'PARTIAL', 'NOT_COMPUTED']))
    expect(['tnd-1001', 'tnd-1002', 'tnd-1003', 'tnd-1004'].map((id) => getTenderDetail(id)!.advisoryEvidenceTier)).toEqual(['PARTIAL', 'SUPPORTED', 'INSUFFICIENT', 'NOT_COMPUTED'])
    expect(getTenderDetail('tnd-1005')?.advisoryEvidenceTier).toBeUndefined()
  })

  it('has every eligibility, generation and review state, and every section tier, on the Deliverables', () => {
    const sections = MOCK_DELIVERABLES.flatMap((d) => d.sections)
    expect(new Set(MOCK_DELIVERABLES.map((d) => d.eligibility))).toEqual(new Set(['GENERATABLE', 'PARTIALLY_GENERATABLE', 'NOT_GENERATABLE']))
    expect(new Set(sections.flatMap((s) => (s.generationState ? [s.generationState] : [])))).toEqual(new Set(['pending', 'generating', 'complete', 'gap', 'failed']))
    expect(new Set(sections.map((s) => s.reviewState))).toEqual(new Set(['Draft', 'In review', 'Returned', 'Approved', 'Abandoned']))
    expect(new Set(sections.map((s) => s.tier))).toEqual(new Set(['SUPPORTED', 'PARTIAL', 'INSUFFICIENT', 'NOT_COMPUTED']))
  })

  it('has a live run and one older than the window', () => {
    const runs = MOCK_DELIVERABLES.flatMap((d) => (d.liveRun ? [d.liveRun] : []))
    expect(runs).toHaveLength(2)
    expect(runs.filter((r) => Date.now() - (r.startedAt ?? 0) > 6 * 3_600_000)).toHaveLength(1)
  })

  it('has gaps found by people, by the AI pre-check and by AI generation, blocking and not', () => {
    expect(new Set(MOCK_GAPS.map((g) => g.foundBy))).toEqual(new Set([undefined, 'ai_precheck', 'ai_generation']))
    const reports = MOCK_GAPS.flatMap((g) => (g.gapReport ? [g.gapReport] : []))
    expect(reports.some((r) => r.blocking)).toBe(true)
    expect(reports.some((r) => !r.blocking)).toBe(true)
    expect(reports.some((r) => r.unresolvedEntities.length > 0)).toBe(true)
    expect(reports.some((r) => r.emptyCollections.length > 0)).toBe(true)
    expect(reports.some((r) => r.missingRoles.length > 1)).toBe(true)
  })
})
