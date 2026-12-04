// A Workflow service problem (RFC 9457 `application/problem+json`) read the way both services send it. The SDK
// parses the body into a ProblemError; the Workflow services name their members `code`, `invalid_params` and
// `trace_id`, which the SDK may leave in `extensions`, so each is read from the SDK's field first and the raw
// member second. A server's `detail` is never the message shown.
import { isProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'

export type WorkflowProblem = {
  status: number
  /** Upper-case machine code, e.g. `RECORD_VERSION_CONFLICT`. */
  code?: string
  invalidParams: { name: string; reason: string }[]
  traceId?: string
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined)

export function readWorkflowProblem(error: unknown): WorkflowProblem | undefined {
  if (!isProblemError(error)) return undefined
  const ext = error.extensions
  const code = str(error.errorCode) ?? str(ext['code'])
  const raw = ext['invalid_params']
  const fromExt = Array.isArray(raw)
    ? raw.flatMap((p) => {
        const o = (p ?? {}) as Record<string, unknown>
        const name = str(o['name'])
        return name ? [{ name, reason: str(o['reason']) ?? '' }] : []
      })
    : []
  const invalidParams = error.validationErrors?.length ? error.validationErrors.map((f) => ({ name: f.field, reason: f.message })) : fromExt
  return { status: error.status, code: code?.toUpperCase(), invalidParams, traceId: str(error.traceId) ?? str(ext['trace_id']) }
}
