// R&G's public routes over the SDK ApiClient (llm_swagger/01-llm-retrieval-generation, pinned in test/contract/swagger):
// R-4 extractions, R-6 classification, R-7 required-input checks, W-1 generations, P-1 collections, P-3 grants.
// Route templates start at /v1: the client adds the same-origin /api prefix. Identity is the gateway's to add, never
// sent from here. R-4 is synchronous for up to 90 s, so it waits 100 s. Ingestion is never called.
import { isProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import type { LlmPort } from '../../domain/repositories/llm-port'
import { toCollectionGrants, toCollections, toExtraction, toGenerationHandle, toRequiredInputCheck, toRoleProposal } from './rg-mappers'
import { withSignal, type ApiScope } from './scope'

/** R-4's synchronous deadline is 90 s; the client waits a little longer. */
export const EXTRACTION_TIMEOUT_MS = 100_000
/** P-1's largest page. */
const COLLECTION_PAGE = 500
/** R-6 reads at most 1,000,000 characters of extracted text. */
const CONTENT_LIMIT = 1_000_000

/** The tender's scope for a call: R&G resolves the collections from the tender id. */
const scopeOf = (tenderId: string) => ({ tender_id: tenderId })

export function createRgAdapter(scope: ApiScope): LlmPort {
  const { client } = scope
  return {
    live: true,
    async proposeRole(input, signal) {
      try {
        const res = await client.post('/v1/classification/propose', {
          body: { content: input.content.slice(0, CONTENT_LIMIT), ...(input.filename ? { filename: input.filename } : {}) },
          retry: false,
          ...withSignal(signal),
        })
        const proposal = toRoleProposal(res.data)
        return proposal.role === 'unknown' && proposal.confidence === 0 ? undefined : proposal
      } catch (error) {
        // A proposal is never a blocker: a busy or throttled service means no suggestion.
        if (isProblemError(error) && (error.status === 429 || error.status === 503)) return undefined
        throw error
      }
    },
    async reExtract(input, signal) {
      const res = await client.post('/v1/extractions', {
        body: { tender_id: input.tenderId, schema_ref: input.schemaRef, scope: scopeOf(input.tenderId) },
        idempotencyKey: input.idempotencyKey,
        timeoutMs: EXTRACTION_TIMEOUT_MS,
        retry: false,
        ...withSignal(signal),
      })
      return toExtraction(res.data, res.status)
    },
    async requiredInputCheck(input, signal) {
      const res = await client.post('/v1/required-input-checks', {
        body: { tender_id: input.tenderId, capability: input.capability, section_types: input.sectionTypes, scope: scopeOf(input.tenderId) },
        retry: false,
        ...withSignal(signal),
      })
      return toRequiredInputCheck(res.data)
    },
    async startGeneration(input, signal) {
      const res = await client.post('/v1/generations', {
        body: {
          tender_id: input.tenderId,
          capability: input.capability,
          scope: scopeOf(input.tenderId),
          requested_mode: input.requestedMode,
          outline_gate: true,
          target_ref: input.targetRef,
          recipients: input.recipients.map((r) => ({ kind: r.kind, id: r.id })),
        },
        // One key per Start click: the SDK reuses it across its own retries, and so does the caller's.
        idempotencyKey: input.idempotencyKey,
        retry: false,
        ...withSignal(signal),
      })
      return toGenerationHandle(res.data, res.status)
    },
    async collectionForTender(tenderId, signal) {
      for (let offset = 0; ; offset += COLLECTION_PAGE) {
        const res = await client.get('/v1/collections', { query: { limit: COLLECTION_PAGE, offset }, ...withSignal(signal) })
        const page = toCollections(res.data)
        const found = page.collections.find((c) => c.tenderId === tenderId)
        if (found) return found
        if (page.collections.length < COLLECTION_PAGE) return undefined
      }
    },
    async collectionGrants(collectionId, signal) {
      const res = await client.get('/v1/collections/:collection_id/grants', { params: { collection_id: collectionId }, query: { limit: COLLECTION_PAGE, offset: 0 }, ...withSignal(signal) })
      return toCollectionGrants(res.data)
    },
  }
}
