// R&G's problem codes (LLM spec §9.2) in the words the screens show. A code is matched on `errorCode`, never on the
// message; one a screen does not know is "Something went wrong". A server's `detail` is never the text.
import { isProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'

type Translate = (key: string, params?: Record<string, string | number>) => string

export type LlmFailure = { text: string; traceId?: string }

function word(code: string, t: Translate): string {
  switch (code) {
    case 'GRANT_LEVEL_INSUFFICIENT':
      return t('llm.errGrantLevel')
    case 'GENERATION_NOT_PERMITTED':
      return t('llm.errGenerationNotPermitted')
    case 'PLAN_NOT_RECOGNISED':
      return t('llm.errPlanNotRecognised')
    case 'TENANT_NOT_ACTIVE':
    case 'DENY_TENANT_READ_ONLY':
      return t('llm.errTenantNotActive')
    // On a tender page, a missing collection means "no access", not "not found".
    case 'COLLECTION_NOT_FOUND':
      return t('llm.errCollectionNotFound')
    case 'IDEMPOTENCY_KEY_CONFLICT':
      return t('llm.errIdempotencyConflict')
    case 'TENDER_CLOSED':
      return t('llm.errTenderClosed')
    case 'PACK_INVALID':
      return t('llm.errPackInvalid')
    case 'EXTRACTION_SCHEMA_VIOLATION':
      return t('llm.errSchemaViolation')
    case 'CONTENT_CHECK_FAILED':
      return t('llm.errContentCheck')
    case 'QUOTA_EXHAUSTED':
      return t('llm.errQuota')
    case 'ARTEFACT_STORE_UNWRITABLE':
    case 'ARTEFACT_STORE_BUSY':
      return t('llm.errStoreUnavailable')
    case 'RETRIEVAL_FAILED':
      return t('llm.errRetrievalFailed')
    // Never "no access": the check itself could not run.
    case 'SCOPE_STORE_UNAVAILABLE':
      return t('llm.errScopeUnavailable')
    case 'INFERENCE_UNAVAILABLE':
      return t('llm.errInference')
    case 'PACK_UNAVAILABLE':
      return t('llm.errPackUnavailable')
    case 'RESIDENCY_CAPACITY':
      return t('llm.errResidency')
    case 'WORKFLOW_ENGINE_UNAVAILABLE':
      return t('llm.errEngine')
    case 'PROFILE_VERSION_NOT_FOUND':
      return t('llm.errProfileVersion')
    case 'FORBIDDEN':
      return t('llm.errForbidden')
    default:
      return t('llm.errGeneric')
  }
}

/** A 403 (the role may not read this) or a 404 (there is nothing to read): the panel has nothing to show, and says nothing. */
export function isAbsence(error: unknown): boolean {
  return isProblemError(error) && (error.status === 403 || error.status === 404)
}

/** The text for a failed R&G call, and the trace id "Copy details" carries. */
export function llmFailure(error: unknown, t: Translate): LlmFailure {
  if (!isProblemError(error)) return { text: t('llm.errGeneric') }
  const code = typeof error.errorCode === 'string' ? error.errorCode.toUpperCase() : ''
  const text = word(code, t)
  return error.traceId ? { text: `${text} ${t('llm.errTrace', { traceId: error.traceId })}`, traceId: error.traceId } : { text }
}
