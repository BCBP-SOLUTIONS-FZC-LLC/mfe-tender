// R&G's answers (snake_case, llm_swagger/01-llm-retrieval-generation) read into the domain's values. A field the
// screens depend on that is missing is a MappingError; an extra field is ignored (a service may add fields).
import type {
  AiCollection,
  CollectionGrants,
  DegradationMarker,
  Eligibility,
  EligibilityState,
  ExtractionResult,
  GapReport,
  GenerationHandle,
  RequiredInputCheck,
  RoleProposal,
} from '../../domain/entities/llm'
import { parseTier } from '../../domain/rules/evidence-rules'
import { array, arrayOrEmpty, boolean, integer, MappingError, object, optString, string, type Json } from './readers'

const STATES: readonly EligibilityState[] = ['GENERATABLE', 'PARTIALLY_GENERATABLE', 'NOT_GENERATABLE']
const MODES = ['assistance', 'automation'] as const

function mode(o: Json, key: string, path: string): (typeof MODES)[number] {
  const v = string(o, key, path)
  const found = MODES.find((m) => m === v)
  if (!found) throw new MappingError(`${path}.${key}`, `one of ${MODES.join(', ')}`)
  return found
}

export function toEligibility(raw: unknown, path = 'eligibility'): Eligibility {
  const o = object(raw, path)
  const state = STATES.find((s) => s === o['state'])
  if (!state) throw new MappingError(`${path}.state`, `one of ${STATES.join(', ')}`)
  const clampReason = optString(o, 'clamp_reason')
  return {
    state,
    requestedMode: mode(o, 'requested_mode', path),
    effectiveMode: mode(o, 'effective_mode', path),
    clamped: boolean(o, 'clamped', path),
    ...(clampReason ? { clampReason } : {}),
  }
}

function strings(raw: unknown, path: string): string[] {
  return arrayOrEmpty(raw, path).map((v, i) => {
    if (typeof v !== 'string') throw new MappingError(`${path}[${i}]`, 'a string')
    return v
  })
}

export function toGapReport(raw: unknown, path: string): GapReport {
  const o = object(raw, path)
  return {
    missingRoles: strings(o['missing_roles'], `${path}.missing_roles`),
    unresolvedEntities: strings(o['unresolved_entities'], `${path}.unresolved_entities`),
    emptyCollections: strings(o['empty_collections'], `${path}.empty_collections`),
    blocking: boolean(o, 'blocking', path),
  }
}

export function toRequiredInputCheck(raw: unknown): RequiredInputCheck {
  const o = object(raw, 'answer')
  const per = object(o['per_section'], 'answer.per_section')
  return {
    perSection: Object.fromEntries(Object.entries(per).map(([type, report]) => [type, toGapReport(report, `answer.per_section.${type}`)])),
    profileVersion: string(o, 'profile_version', 'answer'),
  }
}

export function toRoleProposal(raw: unknown): RoleProposal {
  const o = object(raw, 'answer')
  const confidence = o['confidence']
  if (typeof confidence !== 'number') throw new MappingError('answer.confidence', 'a number')
  return {
    role: string(o, 'proposed_role', 'answer'),
    confidence,
    alternatives: array(o['alternatives'], 'answer.alternatives').map((a, i) => {
      const alt = object(a, `answer.alternatives[${i}]`)
      const c = alt['confidence']
      if (typeof c !== 'number') throw new MappingError(`answer.alternatives[${i}].confidence`, 'a number')
      return { role: string(alt, 'role', `answer.alternatives[${i}]`), confidence: c }
    }),
    taxonomyVersion: string(o, 'taxonomy_version', 'answer'),
  }
}

function toMarkers(raw: unknown): DegradationMarker[] {
  return array(raw, 'answer.degradation_markers').map((m, i) => {
    const o = object(m, `answer.degradation_markers[${i}]`)
    const reason = optString(o, 'reason')
    return { stage: optString(o, 'stage') ?? '', fallback: optString(o, 'applied_fallback') ?? '', ...(reason ? { reason } : {}) }
  })
}

export function toExtraction(raw: unknown, status: number): ExtractionResult {
  const o = object(raw, 'answer')
  const fields = object(o['fields'], 'answer.fields')
  const versionId = optString(o, 'artefact_version_id')
  return {
    artefactId: string(o, 'artefact_id', 'answer'),
    ...(versionId ? { artefactVersionId: versionId } : {}),
    generationId: string(o, 'generation_id', 'answer'),
    schemaVersion: string(o, 'schema_version', 'answer'),
    fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, object(v, `answer.fields.${k}`)])),
    tier: parseTier(o['evidence_tier']),
    eligibility: toEligibility(o['eligibility']),
    markers: toMarkers(o['degradation_markers']),
    reduced: status === 206,
    refused: o['refusal'] !== undefined && o['refusal'] !== null,
  }
}

export function toGenerationHandle(raw: unknown, status: number): GenerationHandle {
  const o = object(raw, 'answer')
  return {
    generationId: string(o, 'generation_id', 'answer'),
    artefactId: string(o, 'artefact_id', 'answer'),
    status: string(o, 'status', 'answer'),
    eligibility: toEligibility(o['eligibility']),
    replay: status === 200,
  }
}

export function toCollections(raw: unknown): { collections: AiCollection[]; count: number } {
  const o = object(raw, 'answer')
  const list = array(o['collections'], 'answer.collections')
  return {
    count: integer(o, 'limit', 'answer'),
    collections: list.map((c, i) => {
      const p = `answer.collections[${i}]`
      const col = object(c, p)
      return { id: string(col, 'id', p), tenderId: optString(col, 'tender_id') ?? '', status: string(col, 'status', p), restricted: boolean(col, 'restricted', p) }
    }),
  }
}

export function toCollectionGrants(raw: unknown): CollectionGrants {
  const o = object(raw, 'answer')
  const fresh = object(o['projection_freshness'], 'answer.projection_freshness')
  const asOf = optString(fresh, 'as_of')
  return {
    asOf,
    boundSeconds: integer(fresh, 'bound_seconds', 'answer.projection_freshness'),
    entries: array(o['entries'], 'answer.entries').map((e, i) => {
      const p = `answer.entries[${i}]`
      const entry = object(e, p)
      const expiresAt = optString(entry, 'expires_at')
      return {
        subjectType: string(entry, 'subject_type', p),
        subjectId: string(entry, 'subject_id', p),
        level: string(entry, 'level', p),
        source: string(entry, 'source', p),
        projectedAt: string(entry, 'projected_at', p),
        ...(expiresAt ? { expiresAt } : {}),
      }
    }),
  }
}
