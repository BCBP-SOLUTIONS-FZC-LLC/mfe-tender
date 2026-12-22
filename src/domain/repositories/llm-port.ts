// Port for LLM Retrieval & Generation (R&G): what the Tender screens ask of it (LLM spec §5.5, §5.7, C4, C16).
// The fixture adapter stands in until LLM-FE-Q1 settles whether the browser calls R&G directly; the API adapter
// is the contract-tested client. A failed call rejects with the SDK's ProblemError; screens word it by `errorCode`.
import type {
  AiCollection,
  CollectionGrants,
  ExtractionResult,
  GenerationHandle,
  RequiredInputCheck,
  RoleProposal,
  StartGenerationInput,
} from '../entities/llm'

export interface LlmPort {
  /** False for the fixture. */
  readonly live: boolean
  /** R-6. Resolves to undefined when there is no suggestion, and for a 429 or 503: a proposal is never a blocker. */
  proposeRole(input: { content: string; filename?: string }, signal?: AbortSignal): Promise<RoleProposal | undefined>
  /** R-4, synchronous up to 90 s. Re-extract for a tender against the Domain Profile's schema. */
  reExtract(input: { tenderId: string; schemaRef: string; idempotencyKey: string }, signal?: AbortSignal): Promise<ExtractionResult>
  /** R-7. Always answers, a blocking gap included. */
  requiredInputCheck(input: { tenderId: string; capability: string; sectionTypes: string[] }, signal?: AbortSignal): Promise<RequiredInputCheck>
  /** W-1. The same `idempotencyKey` answers the same run. */
  startGeneration(input: StartGenerationInput, signal?: AbortSignal): Promise<GenerationHandle>
  /** P-1, then the collection whose tender is this one; undefined when there is none. */
  collectionForTender(tenderId: string, signal?: AbortSignal): Promise<AiCollection | undefined>
  /** P-3. Diagnostic only. */
  collectionGrants(collectionId: string, signal?: AbortSignal): Promise<CollectionGrants>
}
