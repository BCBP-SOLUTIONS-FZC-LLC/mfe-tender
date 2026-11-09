import { ProblemError, typeForStatus } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'

/** A 503 Service Unavailable problem. typeForStatus returns a registry entry; ProblemDetails.type is a URI string. */
export function serviceUnavailable(): ProblemError {
  const entry = typeForStatus(503)
  return new ProblemError({
    type: entry?.id ?? 'about:blank',
    title: 'Service Unavailable',
    status: 503,
    extensions: {},
  })
}
