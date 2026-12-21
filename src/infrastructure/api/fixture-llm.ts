// In-memory LlmPort for tests and the default composition (LLD §15 item 29): deterministic answers shaped like R&G's,
// so every screen state can be shown with no service. `live` is false. The same Idempotency-Key answers the same run.
import type { Eligibility, GapReport } from '../../domain/entities/llm'
import type { LlmPort } from '../../domain/repositories/llm-port'

const ELIGIBLE: Eligibility = { state: 'GENERATABLE', requestedMode: 'automation', effectiveMode: 'automation', clamped: false }

const BLOCKING: GapReport = { missingRoles: ['Bill of quantities'], unresolvedEntities: [], emptyCollections: [], blocking: true }
const CLEAR: GapReport = { missingRoles: [], unresolvedEntities: [], emptyCollections: [], blocking: false }

export function createFixtureLlm(): LlmPort {
  const runs = new Map<string, string>()
  return {
    live: false,
    async proposeRole({ content, filename }) {
      const text = `${filename ?? ''} ${content}`.toLowerCase()
      if (text.includes('boq') || text.includes('bill of quantities')) {
        return { role: 'Commercial Documents', confidence: 0.86, alternatives: [{ role: 'Technical Documents', confidence: 0.09 }], taxonomyVersion: 'fixture-1' }
      }
      return undefined
    },
    async reExtract({ tenderId }) {
      return {
        artefactId: `art-${tenderId}`,
        artefactVersionId: `artv-${tenderId}-2`,
        generationId: `gen-${tenderId}-x`,
        schemaVersion: 'fixture-1',
        fields: { 'kti-1': { value: 'Revised sample value 1' }, 'kti-2': { value: 'Sample value 2' }, 'kti-3': { value: 'Revised sample value 3' } },
        tier: 'PARTIAL',
        eligibility: ELIGIBLE,
        markers: [{ stage: 'rerank', fallback: 'fused_order' }],
        reduced: true,
        refused: false,
      }
    },
    async requiredInputCheck({ sectionTypes }) {
      return { perSection: Object.fromEntries(sectionTypes.map((type) => [type, type === 'bill_of_quantities' ? BLOCKING : CLEAR])), profileVersion: 'fixture-1' }
    },
    async startGeneration(input) {
      const known = runs.get(input.idempotencyKey)
      const generationId = known ?? `gen-${runs.size + 1}`
      runs.set(input.idempotencyKey, generationId)
      return { generationId, artefactId: `art-${generationId}`, status: 'queued', eligibility: ELIGIBLE, replay: known !== undefined }
    },
    async collectionForTender(tenderId) {
      return { id: `col-${tenderId}`, tenderId, status: 'active', restricted: true }
    },
    async collectionGrants() {
      return {
        asOf: '2026-12-21T08:00:00Z',
        boundSeconds: 60,
        entries: [
          { subjectType: 'user', subjectId: 'u-john-adams', level: 'generate', source: 'iam_tender_acl', projectedAt: '2026-12-21T08:00:00Z' },
          { subjectType: 'user', subjectId: 'u-mary-wilson', level: 'answer', source: 'iam_tender_acl', projectedAt: '2026-12-21T08:00:00Z', expiresAt: '2026-12-31T00:00:00Z' },
        ],
      }
    },
  }
}

export const fixtureLlm: LlmPort = createFixtureLlm()
