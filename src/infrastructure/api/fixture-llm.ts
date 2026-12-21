// In-memory LlmPort for tests and the default composition (LLD §15 item 29): deterministic answers shaped like R&G's,
// so every screen state can be shown with no service. `live` is false. The same Idempotency-Key answers the same run.
//
// The tender id picks the scenario, so each state of C5, C8 and C16 is one click away in `npm run dev`
// (with the `tenders.ai-preview` flag): tnd-1001 a reduced-quality re-extract; tnd-1002 a clean, fully supported one;
// tnd-1003 every degradation notice, a low tier and a run clamped to assisted mode, on a frozen collection with many
// grants; tnd-1004 a refusal and no projected grants.
import type { DegradationMarker, Eligibility, ExtractionResult, GapReport, RoleProposal } from '../../domain/entities/llm'
import type { LlmPort } from '../../domain/repositories/llm-port'

const ELIGIBLE: Eligibility = { state: 'GENERATABLE', requestedMode: 'automation', effectiveMode: 'automation', clamped: false }
const CLAMPED: Eligibility = { state: 'GENERATABLE', requestedMode: 'automation', effectiveMode: 'assistance', clamped: true, clampReason: 'your plan allows assisted drafting only' }

const CLEAR: GapReport = { missingRoles: [], unresolvedEntities: [], emptyCollections: [], blocking: false }
const BLOCKING: GapReport = { missingRoles: ['Bill of quantities'], unresolvedEntities: [], emptyCollections: [], blocking: true }

/** What each kind of section needs before the AI writes it (R-7): a blocking gap, a soft gap, or nothing. */
function reportFor(sectionType: string): GapReport {
  switch (sectionType) {
    case 'bill_of_quantities':
      return BLOCKING
    case 'site_survey':
    case 'pricing_summary':
      return { missingRoles: ['Site survey'], unresolvedEntities: [], emptyCollections: ['Pricing history'], blocking: true }
    case 'reference_projects':
    case 'client_testimonials':
      return { missingRoles: [], unresolvedEntities: [], emptyCollections: ['Reference library'], blocking: false }
    case 'technical_standards':
      return { missingRoles: [], unresolvedEntities: ['ISO 9001 clause reference', 'a local building code'], emptyCollections: [], blocking: false }
    default:
      return CLEAR
  }
}

const ROLE_RULES: { words: string[]; role: string; alternatives: { role: string; confidence: number }[]; confidence: number }[] = [
  { words: ['boq', 'bill of quantities', 'pricing', 'price schedule'], role: 'Commercial Documents', confidence: 0.86, alternatives: [{ role: 'Technical Documents', confidence: 0.09 }] },
  { words: ['addendum', 'addenda', 'corrigendum', 'amendment'], role: 'Addenda', confidence: 0.93, alternatives: [{ role: 'Client Documents', confidence: 0.04 }] },
  { words: ['specification', 'tech-spec', 'drawing', 'method statement', 'datasheet'], role: 'Technical Documents', confidence: 0.81, alternatives: [{ role: 'Client Documents', confidence: 0.12 }] },
  { words: ['conditions', 'contract', 'insurance', 'indemnity', 'warranty', 'legal'], role: 'Legal Documents', confidence: 0.78, alternatives: [{ role: 'Client Documents', confidence: 0.15 }, { role: 'Commercial Documents', confidence: 0.05 }] },
  { words: ['site visit', 'site-visit', 'photo', 'survey notes'], role: 'Site Photos', confidence: 0.52, alternatives: [{ role: 'Technical Documents', confidence: 0.31 }, { role: 'Client Documents', confidence: 0.11 }] },
  { words: ['rfp', 'itt', 'invitation to tender', 'cover letter'], role: 'Client Documents', confidence: 0.9, alternatives: [] },
]

const SAMPLE_FIELDS = { 'kti-1': { value: 'Revised sample value 1' }, 'kti-2': { value: 'Sample value 2' }, 'kti-3': { value: 'Revised sample value 3' } }

const EVERY_MARKER: DegradationMarker[] = [
  { stage: 'embed', fallback: 'lexical_only' },
  { stage: 'lexical_search', fallback: 'dense_only' },
  { stage: 'rerank', fallback: 'fused_order' },
  { stage: 'refine', fallback: 'raw_query' },
  { stage: 'refine_instruction', fallback: 'raw_instruction' },
  { stage: 'pack', fallback: 'platform_default' },
  { stage: 'draft', fallback: 'text_as_received', reason: 'truncated' },
  { stage: 'a_new_stage', fallback: 'a_new_fallback' },
]

function extraction(tenderId: string): ExtractionResult {
  const base = { artefactId: `art-${tenderId}`, artefactVersionId: `artv-${tenderId}-2`, generationId: `gen-${tenderId}-x`, schemaVersion: 'fixture-1' }
  switch (tenderId) {
    case 'tnd-1002':
      return { ...base, fields: { ...SAMPLE_FIELDS, 'kti-4': { value: 'SAR 2,750,000' } }, tier: 'SUPPORTED', eligibility: ELIGIBLE, markers: [], reduced: false, refused: false }
    case 'tnd-1003':
      return { ...base, fields: SAMPLE_FIELDS, tier: 'INSUFFICIENT', eligibility: CLAMPED, markers: EVERY_MARKER, reduced: true, refused: false }
    case 'tnd-1004':
      return { ...base, fields: {}, tier: 'NOT_COMPUTED', eligibility: ELIGIBLE, markers: [], reduced: false, refused: true }
    default:
      return { ...base, fields: SAMPLE_FIELDS, tier: 'PARTIAL', eligibility: ELIGIBLE, markers: [{ stage: 'rerank', fallback: 'fused_order' }], reduced: true, refused: false }
  }
}

const AT = '2026-12-21T08:00:00Z'

export function createFixtureLlm(): LlmPort {
  const runs = new Map<string, string>()
  return {
    live: false,
    async proposeRole({ content, filename }): Promise<RoleProposal | undefined> {
      const text = `${filename ?? ''} ${content}`.toLowerCase()
      const rule = ROLE_RULES.find((r) => r.words.some((w) => text.includes(w)))
      return rule ? { role: rule.role, confidence: rule.confidence, alternatives: rule.alternatives, taxonomyVersion: 'fixture-1' } : undefined
    },
    async reExtract({ tenderId }) {
      return extraction(tenderId)
    },
    async requiredInputCheck({ sectionTypes }) {
      return { perSection: Object.fromEntries(sectionTypes.map((type) => [type, reportFor(type)])), profileVersion: 'fixture-1' }
    },
    async startGeneration(input) {
      const known = runs.get(input.idempotencyKey)
      const generationId = known ?? `gen-${runs.size + 1}`
      runs.set(input.idempotencyKey, generationId)
      return { generationId, artefactId: `art-${generationId}`, status: 'queued', eligibility: input.tenderId === 'tnd-1003' ? CLAMPED : ELIGIBLE, replay: known !== undefined }
    },
    async collectionForTender(tenderId) {
      return { id: `col-${tenderId}`, tenderId, status: tenderId === 'tnd-1003' ? 'frozen' : 'active', restricted: true }
    },
    async collectionGrants(collectionId) {
      if (collectionId === 'col-tnd-1004') return { boundSeconds: 60, entries: [] }
      const common = [
        { subjectType: 'user', subjectId: 'u-john-adams', level: 'generate', source: 'iam_tender_acl', projectedAt: AT },
        { subjectType: 'user', subjectId: 'u-mary-wilson', level: 'answer', source: 'iam_tender_acl', projectedAt: AT, expiresAt: '2026-12-31T00:00:00Z' },
      ]
      if (collectionId !== 'col-tnd-1003') return { asOf: AT, boundSeconds: 60, entries: common }
      return {
        asOf: AT,
        boundSeconds: 30,
        entries: [
          ...common,
          { subjectType: 'user', subjectId: 'u-ahmed-khan', level: 'search', source: 'iam_tender_acl', projectedAt: AT },
          { subjectType: 'user', subjectId: 'u-lena-ortiz', level: 'admin', source: 'iam_tender_acl', projectedAt: AT },
          { subjectType: 'group', subjectId: 'g-bid-team', level: 'answer', source: 'iam_tender_acl', projectedAt: AT, expiresAt: '2027-03-01T00:00:00Z' },
          { subjectType: 'user', subjectId: 'u-new-joiner', level: 'a_level_from_a_newer_r_and_g', source: 'iam_tender_acl', projectedAt: AT },
        ],
      }
    },
  }
}

export const fixtureLlm: LlmPort = createFixtureLlm()
