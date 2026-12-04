// IAM's Tender ACL routes over the SDK ApiClient (iam-tender-acl.yaml): TAC-1 list, TAC-2 grant, TAC-3 revoke, plus
// P-4 (members) and `POST /users:batch` for the picker and for names. Route templates start at /v1: the client adds
// the same-origin /api prefix. The tenant id in a path comes from the session context and must equal the token's.
import type { AccessGrant } from '../../domain/entities/tender'
import type { PersonName } from '../../domain/entities/workflow'
import type { TenderAccessPort } from '../../domain/repositories/tender-access-port'
import { createPeopleAdapter } from './iam-people'
import { requireTenant, withSignal, type ApiScope } from './scope'
import { toAclPage, toMemberPage, toWireExpiry, toWireLevel, type AclEntry } from './access-mappers'

/** TAC-1's largest page. */
const ACL_PAGE = 500
/** P-4's largest page, and `POST /users:batch`'s largest batch. */
const MEMBER_PAGE = 200
const ACL = '/v1/tenants/:id/tenders/:tender_id/acl'

export function createTenderAccessAdapter(scope: ApiScope): TenderAccessPort {
  const { client } = scope
  const people = createPeopleAdapter(scope)

  /** Names for any number of ids, in batches of 200; an id the service does not know stays as the id. */
  async function names(ids: readonly string[], signal?: AbortSignal): Promise<Map<string, string>> {
    const unique = [...new Set(ids)]
    const out = new Map<string, string>()
    for (let i = 0; i < unique.length; i += MEMBER_PAGE) {
      const batch = await people.users(unique.slice(i, i + MEMBER_PAGE), signal)
      for (const u of batch.users) out.set(u.userId, u.displayName)
    }
    return out
  }

  async function allEntries(tenderId: string, signal?: AbortSignal): Promise<AclEntry[]> {
    const out: AclEntry[] = []
    for (;;) {
      const res = await client.get(ACL, { params: { id: requireTenant(scope), tender_id: tenderId }, query: { limit: ACL_PAGE, offset: out.length }, ...withSignal(signal) })
      const page = toAclPage(res.data)
      out.push(...page.entries)
      if (!page.hasMore || page.entries.length === 0) return out
    }
  }

  return {
    live: true,
    async list(tenderId, signal): Promise<AccessGrant[]> {
      const entries = await allEntries(tenderId, signal)
      const named = await names(entries.flatMap((e) => [e.userId, ...(e.grantedBy ? [e.grantedBy] : [])]), signal)
      const nameOf = (id: string) => named.get(id) ?? id
      return entries.map(({ grantedBy, ...e }) => ({ ...e, user: nameOf(e.userId), grantor: grantedBy ? nameOf(grantedBy) : '' }))
    },
    async grant(tenderId, request) {
      await client.post(ACL, {
        params: { id: requireTenant(scope), tender_id: tenderId },
        body: {
          user_id: request.userId,
          access_level: toWireLevel(request.level),
          ...(request.expiresAt ? { expires_at: toWireExpiry(request.expiresAt) } : {}),
          ...(request.reason ? { reason: request.reason } : {}),
        },
      })
    },
    async revoke(tenderId, grant) {
      await client.delete(`${ACL}/:user_id`, { params: { id: requireTenant(scope), tender_id: tenderId, user_id: grant.userId }, body: { record_version: grant.recordVersion } })
    },
    async members(signal): Promise<PersonName[]> {
      const ids: string[] = []
      let cursor: string | undefined
      do {
        const res = await client.get('/v1/tenants/:id/members', { params: { id: requireTenant(scope) }, query: { limit: MEMBER_PAGE, ...(cursor ? { cursor } : {}) }, ...withSignal(signal) })
        const page = toMemberPage(res.data)
        ids.push(...page.active)
        cursor = page.nextCursor
      } while (cursor)
      const named = await names(ids, signal)
      return ids.map((userId) => ({ userId, displayName: named.get(userId) ?? userId }))
    },
  }
}
