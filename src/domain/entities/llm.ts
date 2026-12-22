// The LLM Retrieval & Generation values the Tender screens show (LLM spec §2.3, §2.4, §5.5, §5.7), in the domain's
// words. R&G's wire names (snake_case) are read in infrastructure/api/rg-mappers.ts only.

/** Ordered lowest first. `NOT_COMPUTED` is "Not graded": never green, never neutral-positive. */
export type EvidenceTier = 'NOT_COMPUTED' | 'INSUFFICIENT' | 'PARTIAL' | 'SUPPORTED'

export type EligibilityState = 'GENERATABLE' | 'PARTIALLY_GENERATABLE' | 'NOT_GENERATABLE'

export type Eligibility = {
  state: EligibilityState
  requestedMode: 'assistance' | 'automation'
  effectiveMode: 'assistance' | 'automation'
  clamped: boolean
  clampReason?: string
}

/** A step that ran in a reduced mode. `reason` is free text: never branch on it except `truncated`. */
export type DegradationMarker = { stage: string; fallback: string; reason?: string }

/** R-7's report for one section type, also carried by `GenerationGapReported`. */
export type GapReport = {
  missingRoles: string[]
  unresolvedEntities: string[]
  emptyCollections: string[]
  blocking: boolean
}

export type RequiredInputCheck = { perSection: Record<string, GapReport>; profileVersion: string }

/** R-6: a proposal the user confirms. `role` is `unknown` with confidence 0 when there is none. */
export type RoleProposal = {
  role: string
  confidence: number
  alternatives: { role: string; confidence: number }[]
  taxonomyVersion: string
}

/** R-4. `fields` is Tender's to interpret: one object per schema field, `value` the text to suggest. */
export type ExtractionResult = {
  artefactId: string
  artefactVersionId?: string
  generationId: string
  schemaVersion: string
  fields: Record<string, Record<string, unknown>>
  tier: EvidenceTier
  eligibility: Eligibility
  markers: DegradationMarker[]
  /** True for a `206`: the answer ran with reduced quality. */
  reduced: boolean
  refused: boolean
}

export type GenerationRecipient = { kind: 'user' | 'department'; id: string }

/** W-1. The `idempotencyKey` is one per Start click, reused on a retry. */
export type StartGenerationInput = {
  tenderId: string
  capability: string
  targetRef: string
  requestedMode: 'assistance' | 'automation'
  recipients: GenerationRecipient[]
  idempotencyKey: string
}

export type GenerationHandle = {
  generationId: string
  artefactId: string
  status: string
  eligibility: Eligibility
  /** True when the same key had already started this run (`200`, not `202`). */
  replay: boolean
}

/** P-1: the tender's knowledge collection. */
export type AiCollection = { id: string; tenderId: string; status: string; restricted: boolean }

/** P-3: R&G's last projection of IAM's grants. Never the source of truth (`authoritative` is always false). */
export type CollectionGrants = {
  entries: { subjectType: string; subjectId: string; level: string; source: string; projectedAt: string; expiresAt?: string }[]
  asOf?: string
  boundSeconds: number
}

export type GenerationState = 'pending' | 'generating' | 'complete' | 'gap' | 'failed'
