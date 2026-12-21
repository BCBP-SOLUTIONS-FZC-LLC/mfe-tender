import type { DocumentIngestion, IngestionState } from '../entities/tender'

/**
 * How a document version's Ingestion state reads on the Documents screen (LLM spec C4, §9.5).
 * Ingestion's `reason`, `cause` and `hold_reason` are closed lists; a code not in them is `unknown`,
 * never a guess. The words are the page's, one catalogue key per `notice` code.
 */

export type IngestionAction = 'replace_source' | 'supply_role' | 'retry_later' | 'contact_support'

/** One code per sentence the screen can show for a quarantine or a hold. */
export type IngestionNotice =
  | 'unsupported_format'
  | 'size_exceeded'
  | 'infected'
  | 'scan_inconclusive'
  | 'out_of_taxonomy'
  | 'empty_extraction'
  | 'parse_timeout'
  | 'embed_failure'
  | 'store_failure'
  | 'collection_contract_violation'
  | 'collection_purging'
  | 'input_contract_violation'
  | 'limit_exceeded'
  | 'password_protected'
  | 'corrupt_file'
  | 'source_unavailable'
  | 'hold_timeout'
  | 'stage_timeout'
  | 'unclassified'
  | 'unknown'
  | 'hold'
  | 'collection_frozen'
  | 'key_access_denied'

export type IngestionView = {
  state: IngestionState
  tone: 'green' | 'amber' | 'red' | 'neutral'
  /** Only an `indexed` version feeds AI answers and drafts. */
  feedsAi: boolean
  notice?: IngestionNotice
  actions: IngestionAction[]
  /** Ingestion's own codes, for "Copy details". */
  details?: string
  heldSince?: string
  /** Pages of an indexed version that AI answers will not use. */
  pagesNeedsReview?: number
}

type Remedy = { notice: IngestionNotice; actions: IngestionAction[] }

const UNKNOWN: Remedy = { notice: 'unknown', actions: ['contact_support'] }

/** The reasons whose remedy does not depend on the cause. */
const BY_REASON: Record<string, Remedy> = {
  unsupported_format: { notice: 'unsupported_format', actions: ['replace_source'] },
  size_exceeded: { notice: 'size_exceeded', actions: ['replace_source'] },
  out_of_taxonomy: { notice: 'out_of_taxonomy', actions: ['supply_role'] },
  empty_extraction: { notice: 'empty_extraction', actions: ['replace_source'] },
  parse_timeout: { notice: 'parse_timeout', actions: ['retry_later'] },
  store_failure: { notice: 'store_failure', actions: ['retry_later'] },
  collection_contract_violation: { notice: 'collection_contract_violation', actions: ['contact_support'] },
  collection_purging: { notice: 'collection_purging', actions: [] },
  input_contract_violation: { notice: 'input_contract_violation', actions: ['contact_support'] },
  limit_exceeded: { notice: 'limit_exceeded', actions: ['replace_source'] },
}

const STAGE_FAILURE: Record<string, Remedy> = {
  password_protected: { notice: 'password_protected', actions: ['replace_source'] },
  corrupt_file: { notice: 'corrupt_file', actions: ['replace_source'] },
  source_unavailable: { notice: 'source_unavailable', actions: ['retry_later', 'contact_support'] },
  source_decrypt_failed: { notice: 'source_unavailable', actions: ['retry_later', 'contact_support'] },
  hold_timeout: { notice: 'hold_timeout', actions: ['retry_later'] },
  stage_timeout: { notice: 'stage_timeout', actions: ['retry_later'] },
  dlq_drained: { notice: 'unclassified', actions: ['contact_support'] },
  unclassified: { notice: 'unclassified', actions: ['contact_support'] },
}

function quarantineRemedy(reason: string, cause: string | undefined): Remedy {
  if (reason === 'virus_scan_failure') {
    if (cause === 'infected') return { notice: 'infected', actions: ['replace_source'] }
    if (cause === 'scan_inconclusive') return { notice: 'scan_inconclusive', actions: ['replace_source', 'contact_support'] }
    return UNKNOWN
  }
  if (reason === 'embed_failure') {
    // retry_exhausted is the platform's (a retry may work); every other cause is a contract problem.
    return cause === 'retry_exhausted'
      ? { notice: 'embed_failure', actions: ['retry_later'] }
      : { notice: 'embed_failure', actions: ['contact_support'] }
  }
  if (reason === 'stage_failure') return (cause !== undefined && STAGE_FAILURE[cause]) || UNKNOWN
  return BY_REASON[reason] ?? UNKNOWN
}

function toneOf(state: IngestionState): IngestionView['tone'] {
  if (state === 'indexed') return 'green'
  if (state === 'quarantined') return 'red'
  if (state === 'received' || state === 'parsing') return 'amber'
  return 'neutral'
}

/** The view of one version's Ingestion state. A hold is never a failure and has no action. */
export function describeIngestion(ingestion: DocumentIngestion): IngestionView {
  const { state } = ingestion
  const view: IngestionView = { state, tone: toneOf(state), feedsAi: state === 'indexed', actions: [] }
  if (state === 'quarantined') {
    const reason = ingestion.quarantine?.reason ?? ''
    const cause = ingestion.quarantine?.cause
    const remedy = quarantineRemedy(reason, cause)
    view.notice = remedy.notice
    view.actions = [...remedy.actions]
    view.details = [reason, cause, ingestion.quarantine?.stageFailed].filter(Boolean).join(' / ')
  } else if ((state === 'received' || state === 'parsing') && ingestion.holdReason) {
    view.notice =
      ingestion.holdReason === 'collection_frozen' || ingestion.holdReason === 'key_access_denied' ? ingestion.holdReason : 'hold'
    view.heldSince = ingestion.heldSince
  } else if (state === 'indexed' && (ingestion.pagesNeedsReview ?? 0) > 0) {
    view.pagesNeedsReview = ingestion.pagesNeedsReview
  }
  return view
}
