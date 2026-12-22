import { useCurrentUser, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../constants/app'

/** The signed-in user's name for audit fields (grantor, corrected by). */
export function useActorName(): string {
  const user = useCurrentUser()
  const t = useT(APP_ID)
  return user?.name ?? user?.email ?? t('user.default')
}

/** An Idempotency-Key: a full UUID, so two intents never share one. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}

/** A client-side id for a row added before the backend assigns one. */
export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
}
