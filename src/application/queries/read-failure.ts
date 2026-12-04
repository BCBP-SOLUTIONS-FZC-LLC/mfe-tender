// What a failed Workflow read means for a screen and for a retry (LLD §11). The application layer imports no package,
// so the SDK's error classes (ProblemError, NetworkError, TimeoutError) are recognised by their `name`.

/** A 403 reads "You don't have access", a 404 "not found", anything else "unavailable". */
export type ReadFailure = 'forbidden' | 'not-found' | 'unavailable'

const named = (error: unknown, name: string): boolean => error instanceof Error && error.name === name

/** The HTTP status of an SDK ProblemError, else undefined. */
function problemStatus(error: unknown): number | undefined {
  return named(error, 'ProblemError') ? (error as Error & { status?: number }).status : undefined
}

export function readFailure(error: unknown): ReadFailure {
  const status = problemStatus(error)
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  return 'unavailable'
}

/**
 * A read may run again on no response, a timeout, 429 or 503, twice at most; never on another 4xx. Mutations are
 * retried only with their own Idempotency-Key, by their own code.
 */
export function isRetryableRead(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false
  if (named(error, 'NetworkError') || named(error, 'TimeoutError')) return true
  const status = problemStatus(error)
  return status === 429 || status === 503
}
