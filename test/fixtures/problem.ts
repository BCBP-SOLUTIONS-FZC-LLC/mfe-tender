import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { PlatformProblemTypes, ProblemError, parseProblemResponse } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'

// The body is the SDK's (mockProblem writes it as platform-gincommon does) and so is the parse, so a
// test never hand-builds a problem that drifts from what the SDK reads (test/unit/sdk/no-sdk-duplicates).
// Parsed once here because the fake repositories that throw it are synchronous.
const SERVICE_UNAVAILABLE = await parseProblemResponse(mockProblem(PlatformProblemTypes.ServiceUnavailable))

/** A fresh 503 Service Unavailable problem, as the SDK parses one from a gateway response. */
export function serviceUnavailable(): ProblemError {
  return new ProblemError(SERVICE_UNAVAILABLE)
}

/** An R&G problem (`errorCode`, `traceId`), parsed by the SDK as the browser would read it. */
export async function rgProblem(errorCode: string, status: number): Promise<ProblemError> {
  const body = { type: `https://errors.bcbp.io/retrieval-generation/${errorCode.toLowerCase().replaceAll('_', '-')}`, title: errorCode, status, errorCode, traceId: 'trace-123' }
  const response = new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/problem+json' } })
  return new ProblemError(await parseProblemResponse(response))
}
