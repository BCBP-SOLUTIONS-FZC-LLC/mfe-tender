import { describe, expect, it } from 'vitest'
import { isAbsence, llmFailure } from '../../../src/presentation/features/tender/llm-errors'
import { serviceUnavailable, rgProblem } from '../../fixtures/problem'

/** Echoes the key, so each code is shown to reach its own sentence. */
const t = (key: string, params?: Record<string, string | number>) => (params ? `${key} ${JSON.stringify(params)}` : key)

describe('R&G problem codes', () => {
  it.each([
    ['GRANT_LEVEL_INSUFFICIENT', 403, 'llm.errGrantLevel'],
    ['GENERATION_NOT_PERMITTED', 403, 'llm.errGenerationNotPermitted'],
    ['PLAN_NOT_RECOGNISED', 403, 'llm.errPlanNotRecognised'],
    ['TENANT_NOT_ACTIVE', 403, 'llm.errTenantNotActive'],
    ['DENY_TENANT_READ_ONLY', 403, 'llm.errTenantNotActive'],
    ['COLLECTION_NOT_FOUND', 404, 'llm.errCollectionNotFound'],
    ['IDEMPOTENCY_KEY_CONFLICT', 409, 'llm.errIdempotencyConflict'],
    ['TENDER_CLOSED', 409, 'llm.errTenderClosed'],
    ['PACK_INVALID', 422, 'llm.errPackInvalid'],
    ['EXTRACTION_SCHEMA_VIOLATION', 422, 'llm.errSchemaViolation'],
    ['CONTENT_CHECK_FAILED', 422, 'llm.errContentCheck'],
    ['QUOTA_EXHAUSTED', 429, 'llm.errQuota'],
    ['ARTEFACT_STORE_UNWRITABLE', 503, 'llm.errStoreUnavailable'],
    ['ARTEFACT_STORE_BUSY', 503, 'llm.errStoreUnavailable'],
    ['RETRIEVAL_FAILED', 503, 'llm.errRetrievalFailed'],
    ['SCOPE_STORE_UNAVAILABLE', 503, 'llm.errScopeUnavailable'],
    ['INFERENCE_UNAVAILABLE', 503, 'llm.errInference'],
    ['PACK_UNAVAILABLE', 503, 'llm.errPackUnavailable'],
    ['RESIDENCY_CAPACITY', 503, 'llm.errResidency'],
    ['WORKFLOW_ENGINE_UNAVAILABLE', 503, 'llm.errEngine'],
    ['PROFILE_VERSION_NOT_FOUND', 404, 'llm.errProfileVersion'],
    ['FORBIDDEN', 403, 'llm.errForbidden'],
    ['INTERNAL_ERROR', 500, 'llm.errGeneric'],
    ['A_CODE_FROM_THE_FUTURE', 500, 'llm.errGeneric'],
  ])('%s is worded as %s, with the trace id', async (code, status, key) => {
    expect(llmFailure(await rgProblem(code, status), t)).toEqual({ text: `${key} llm.errTrace {"traceId":"trace-123"}`, traceId: 'trace-123' })
  })

  it('matches the code without regard to case, and words a problem with no code as generic', async () => {
    expect(llmFailure(await rgProblem('quota_exhausted', 429), t).text).toContain('llm.errQuota')
    expect(llmFailure(serviceUnavailable(), t).text).toContain('llm.errGeneric')
  })

  it('words anything that is not a problem as generic, with no trace', () => {
    expect(llmFailure(new Error('boom'), t)).toEqual({ text: 'llm.errGeneric' })
    expect(llmFailure('x', t)).toEqual({ text: 'llm.errGeneric' })
  })

  it('treats only 403 and 404 as absence', async () => {
    expect(isAbsence(await rgProblem('FORBIDDEN', 403))).toBe(true)
    expect(isAbsence(await rgProblem('COLLECTION_NOT_FOUND', 404))).toBe(true)
    expect(isAbsence(await rgProblem('SCOPE_STORE_UNAVAILABLE', 503))).toBe(false)
    expect(isAbsence(new Error('x'))).toBe(false)
  })
})
