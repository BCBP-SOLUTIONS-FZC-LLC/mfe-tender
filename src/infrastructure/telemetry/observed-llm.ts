// Every call to R&G is observed here, through the platform SDK only: a counted and timed call (the metrics port) and a
// log line for a failure (the SDK logger, which scrubs sensitive keys). The trace is the SDK HTTP client's: it opens the
// request span and injects traceparent for its own origin, and the log line carries the response's trace id. This remote
// opens no span of its own: web-shell does not share the SDK's /tracing subpath, so importing it would fail to load
// ("Shared module .../tracing doesn't exist in shared scope"; docs/lld/web-shell-share-tracing-ask.md). No document text,
// tender content or user text is ever put on a log or a label: only the operation, status, errorCode and trace id.
import { getLogger } from '@bcbp-solutions-fzc-llc/frontend-sdk/logging'
import { isProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import type { LlmOperation, TenderTelemetry } from '../../domain/events/tender-events'
import type { LlmPort } from '../../domain/repositories/llm-port'
import { APP_ID } from '../../shared/constants/app'

/** A system or transport fault (5xx, timeout, network): the registry's `error`. A 403, 409, 422 or 429 is an answer. */
function isFault(error: unknown): boolean {
  return !isProblemError(error) || error.status >= 500
}

function describe(error: unknown): Record<string, unknown> {
  if (isProblemError(error)) return { status: error.status, errorCode: error.errorCode, traceId: error.traceId }
  return { kind: error instanceof Error ? error.name : 'unknown' }
}

/** `port` with every call counted, timed and, when it fails, logged. */
export function observeLlm(port: LlmPort, telemetry: Pick<TenderTelemetry, 'llmCallStarted'>): LlmPort {
  const adapter = port.live ? 'api' : 'fixture'
  async function observed<T>(operation: LlmOperation, call: () => Promise<T>): Promise<T> {
    const finished = telemetry.llmCallStarted(operation)
    try {
      const result = await call()
      finished('success')
      return result
    } catch (error) {
      // An abort is the person's Cancel or leaving the page: not a call that finished, so not counted, not logged.
      if (!(error instanceof Error && error.name === 'AbortedError')) {
        finished(isFault(error) ? 'error' : 'success')
        const log = getLogger({ mfe: APP_ID })
        const attrs = { operation, adapter, ...describe(error) }
        if (isFault(error)) log.warn('R&G call failed', attrs)
        else log.info('R&G call refused', attrs)
      }
      throw error
    }
  }
  return {
    get live() {
      return port.live
    },
    proposeRole: (input, signal) => observed('propose_role', () => port.proposeRole(input, signal)),
    reExtract: (input, signal) => observed('re_extract', () => port.reExtract(input, signal)),
    requiredInputCheck: (input, signal) => observed('required_input_check', () => port.requiredInputCheck(input, signal)),
    startGeneration: (input, signal) => observed('start_generation', () => port.startGeneration(input, signal)),
    collectionForTender: (tenderId, signal) => observed('collection_for_tender', () => port.collectionForTender(tenderId, signal)),
    collectionGrants: (collectionId, signal) => observed('collection_grants', () => port.collectionGrants(collectionId, signal)),
  }
}
