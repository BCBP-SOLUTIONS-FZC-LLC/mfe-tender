// What a failed grant or revoke means for the Access page (IAM Tender ACL, LLD §15 item 25), read from the problem's
// status and its `errorCode`. Only the codes IAM documents are told apart; anything else is `unavailable`. The
// application layer imports no package, so the SDK's ProblemError is recognised by its `name`, as in read-failure.ts.

export type AccessFailure = 'already-has-access' | 'changed' | 'not-active-member' | 'invalid-expiry' | 'forbidden' | 'unavailable'

type ProblemLike = Error & { status?: number; errorCode?: string }

export function accessFailure(error: unknown, action: 'grant' | 'revoke'): AccessFailure {
  if (!(error instanceof Error) || error.name !== 'ProblemError') return 'unavailable'
  const { status, errorCode } = error as ProblemLike
  const code = (errorCode ?? '').toUpperCase()
  if (status === 403) return 'forbidden'
  if (code === 'DUPLICATE_GRANT' || (status === 409 && action === 'grant')) return 'already-has-access'
  if (code === 'OPTIMISTIC_LOCK_CONFLICT' || (status === 409 && action === 'revoke')) return 'changed'
  if (code === 'GRANTEE_NOT_ACTIVE_MEMBER') return 'not-active-member'
  if (code === 'INVALID_EXPIRY') return 'invalid-expiry'
  return 'unavailable'
}
