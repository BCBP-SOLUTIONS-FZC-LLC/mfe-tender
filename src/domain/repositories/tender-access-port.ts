// Port for a restricted tender's access grants (LLD §15 item 25): IAM's Tender ACL routes TAC-1/2/3 and the member
// picker. Restricting the tender itself stays on TenderRepository (a Tender route, not IAM's).
import type { AccessGrant } from '../entities/tender'
import type { PersonName } from '../entities/workflow'

/** `expiresAt` is a calendar date (`YYYY-MM-DD`); absent means the grant never expires. */
export type GrantRequest = { userId: string; level: AccessGrant['level']; expiresAt?: string; reason?: string }

export interface TenderAccessPort {
  /** False for the fixture: the Access page then keeps its repository-backed grants. */
  readonly live: boolean
  /** Every grant not yet revoked (an expired one is still listed), across all pages. */
  list(tenderId: string, signal?: AbortSignal): Promise<AccessGrant[]>
  /** Rejects with a 409 problem when the user already has access and a 422 when they are not an active member. */
  grant(tenderId: string, request: GrantRequest): Promise<void>
  /** Sends the `record_version` the grant was read with; a 409 means it changed since. */
  revoke(tenderId: string, grant: { userId: string; recordVersion: number }): Promise<void>
  /** Active members only, named, for the picker. */
  members(signal?: AbortSignal): Promise<PersonName[]>
}
