// Reads IAM's Tender ACL answers (TAC-1/2/3) and the member list (P-4) into domain values. Levels are lower case on
// the wire (`view`, `edit`, `approve`) and the `View` / `Edit` / `Approve` codes in the UI; `expires_at` is a
// timestamp on the wire and a calendar date (or `Never`) in the UI.
import type { AccessGrant } from '../../domain/entities/tender'
import { arrayOrEmpty, object, oneOf, optBoolean, optString, string, integer, MappingError } from './readers'

const WIRE_LEVELS = ['view', 'edit', 'approve'] as const
type WireLevel = (typeof WIRE_LEVELS)[number]
const UI_LEVEL: Record<WireLevel, AccessGrant['level']> = { view: 'View', edit: 'Edit', approve: 'Approve' }
const WIRE_LEVEL: Record<AccessGrant['level'], WireLevel> = { View: 'view', Edit: 'edit', Approve: 'approve' }

/** The stored expiry of a grant with no end date (the fixture's and the page's code). */
export const NEVER = 'Never'

export const toWireLevel = (level: AccessGrant['level']): WireLevel => WIRE_LEVEL[level]

/** A calendar date's last second in UTC: the grant is good through that day. */
export const toWireExpiry = (date: string): string => `${date}T23:59:59Z`

/** A grant as TAC-1 lists it, before the user ids are replaced by names. */
export type AclEntry = Omit<AccessGrant, 'user' | 'grantor'> & { userId: string; recordVersion: number; grantedBy?: string }

export type AclPage = { entries: AclEntry[]; hasMore: boolean }

function toAclEntry(body: unknown, path: string): AclEntry {
  const o = object(body, path)
  const expires = optString(o, 'expires_at')
  if (expires !== undefined && !/^\d{4}-\d{2}-\d{2}/.test(expires)) throw new MappingError(`${path}.expires_at`, 'a timestamp')
  const grantedBy = optString(o, 'granted_by')
  return {
    id: string(o, 'id', path),
    userId: string(o, 'user_id', path),
    level: UI_LEVEL[oneOf(o, 'access_level', WIRE_LEVELS, path)],
    reason: optString(o, 'reason') ?? '',
    expiresAt: expires ? expires.slice(0, 10) : NEVER,
    recordVersion: integer(o, 'record_version', path),
    ...(grantedBy ? { grantedBy } : {}),
  }
}

export function toAclPage(body: unknown): AclPage {
  const o = object(body, 'acl')
  return {
    entries: arrayOrEmpty(o['entries'], 'acl.entries').map((e, i) => toAclEntry(e, `acl.entries[${i}]`)),
    hasMore: optBoolean(o, 'has_more') ?? false,
  }
}

export type MemberPage = { active: string[]; nextCursor?: string }

/** P-4: the ids of the members whose status is `active`, and the cursor for the next page. */
export function toMemberPage(body: unknown): MemberPage {
  const o = object(body, 'members')
  const items = arrayOrEmpty(o['items'], 'members.items').map((m, i) => object(m, `members.items[${i}]`))
  const next = optString(o, 'next_cursor')
  return {
    active: items.filter((m) => m['status'] === 'active').map((m, i) => string(m, 'user_id', `members.items[${i}]`)),
    ...(next ? { nextCursor: next } : {}),
  }
}
