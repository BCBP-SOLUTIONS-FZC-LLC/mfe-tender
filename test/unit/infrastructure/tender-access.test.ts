// The Tender ACL mappers and adapter edges the contract test does not reach, the fixture adapter, the failure
// reader and the composition switch (LLD §15 item 25).
import { parseProblemResponse, typeForStatus, type ProblemDetails } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { describe, expect, it, vi } from 'vitest'
import { createTenderAccess, tenderServices } from '../../../src/app/providers/composition'
import { accessFailure } from '../../../src/application/queries/access-failure'
import { toAclPage, toMemberPage, toWireExpiry, toWireLevel } from '../../../src/infrastructure/api/access-mappers'
import { createFixtureTenderAccess, fixtureTenderAccess } from '../../../src/infrastructure/api/fixture-tender-access'
import { createTenderAccessAdapter } from '../../../src/infrastructure/api/iam-tender-acl'
import { MappingError } from '../../../src/infrastructure/api/readers'

const problem = (status: number, extra: Partial<ProblemDetails> = {}) => parseProblemResponse(mockProblem(typeForStatus(status)!, extra))
const entry = (over: Record<string, unknown> = {}) => ({ id: 'g1', user_id: 'u1', access_level: 'view', record_version: 2, ...over })

describe('Tender ACL mappers', () => {
  it('map the wire levels both ways and make an expiry the last second of the day in UTC', () => {
    expect(['View', 'Edit', 'Approve'].map((l) => toWireLevel(l as 'View'))).toEqual(['view', 'edit', 'approve'])
    expect(toWireExpiry('2027-01-31')).toBe('2027-01-31T23:59:59Z')
  })

  it('read a grant with no expiry, reason or grantor, and a null expiry, as Never with an empty reason', () => {
    const page = toAclPage({ entries: [entry(), entry({ expires_at: null })] })
    expect(page.hasMore).toBe(false)
    expect(page.entries[0]).toEqual({ id: 'g1', userId: 'u1', level: 'View', reason: '', expiresAt: 'Never', recordVersion: 2 })
    expect(page.entries[1]!.expiresAt).toBe('Never')
    expect(toAclPage({}).entries).toEqual([])
  })

  it('refuse a level it does not know, an expiry that is not a timestamp and a missing record_version', () => {
    expect(() => toAclPage({ entries: [entry({ access_level: 'admin' })] })).toThrow(MappingError)
    expect(() => toAclPage({ entries: [entry({ expires_at: 'soon' })] })).toThrow(MappingError)
    expect(() => toAclPage({ entries: [entry({ record_version: undefined })] })).toThrow(MappingError)
  })

  it('keep only active members and the cursor', () => {
    expect(toMemberPage({ items: [{ user_id: 'a', status: 'active' }, { user_id: 'b', status: 'left' }], next_cursor: 'c' })).toEqual({ active: ['a'], nextCursor: 'c' })
    expect(toMemberPage({})).toEqual({ active: [] })
  })
})

describe('Tender ACL adapter', () => {
  const scope = (get: ReturnType<typeof vi.fn>) => ({ client: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } as never, tenantId: () => 't1' })

  it('stops paging on an empty page even when the service says there is more', async () => {
    const get = vi.fn(async () => ({ data: { entries: [], has_more: true } }))
    expect(await createTenderAccessAdapter(scope(get)).list('tnd')).toEqual([])
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('names users in batches of 200 and keeps the id for one nobody can name', async () => {
    const ids = Array.from({ length: 450 }, (_, i) => `u${i}`)
    const post = vi.fn(async (_t: string, o: { body: { ids: string[] } }) => ({ data: { users: o.body.ids.filter((id) => id === 'u0').map((id) => ({ id, display_name: 'Zero' })), missing: [] } }))
    const get = vi.fn(async (route: string) =>
      route.endsWith('/members') ? { data: { items: ids.map((user_id) => ({ user_id, status: 'active' })) } } : { data: { entries: [] } },
    )
    const adapter = createTenderAccessAdapter({ ...scope(get), client: { get, post } as never })
    const members = await adapter.members()
    expect(post).toHaveBeenCalledTimes(3)
    expect(members[0]).toEqual({ userId: 'u0', displayName: 'Zero' })
    expect(members[1]).toEqual({ userId: 'u1', displayName: 'u1' })
  })

  it('lists a grant whose grantor is unknown with an empty grantor', async () => {
    const get = vi.fn(async () => ({ data: { entries: [entry()] } }))
    const post = vi.fn(async () => ({ data: { users: [], missing: ['u1'] } }))
    const [grant] = await createTenderAccessAdapter({ client: { get, post } as never, tenantId: () => 't1' }).list('tnd')
    expect(grant).toMatchObject({ user: 'u1', grantor: '' })
  })
})

describe('fixture Tender access', () => {
  it('is not live, lists, grants, refuses a second grant, revokes and picks members', async () => {
    const access = createFixtureTenderAccess()
    expect(access.live).toBe(false)
    expect((await access.list('t')).map((g) => g.user)).toEqual(['John Adams', 'Mary Wilson', 'Legal Director'])
    expect((await access.members()).length).toBe(3)
    await expect(access.grant('t', { userId: 'u-john-adams', level: 'View' })).rejects.toThrow('already has access')
    await access.grant('t', { userId: 'u-new', level: 'Edit', expiresAt: '2027-01-01', reason: 'x' })
    const added = (await access.list('t')).find((g) => g.userId === 'u-new')!
    expect(added).toMatchObject({ user: 'u-new', level: 'Edit', expiresAt: '2027-01-01', reason: 'x' })
    await access.revoke('t', { userId: 'u-new', recordVersion: added.recordVersion! })
    expect((await access.list('t')).some((g) => g.userId === 'u-new')).toBe(false)
  })
})

describe('accessFailure', () => {
  it('tells apart what IAM documents', async () => {
    expect(accessFailure(await problem(409, { errorCode: 'duplicate_grant' }), 'grant')).toBe('already-has-access')
    expect(accessFailure(await problem(409), 'grant')).toBe('already-has-access')
    expect(accessFailure(await problem(409, { errorCode: 'OPTIMISTIC_LOCK_CONFLICT' }), 'revoke')).toBe('changed')
    expect(accessFailure(await problem(409), 'revoke')).toBe('changed')
    expect(accessFailure(await problem(422, { errorCode: 'GRANTEE_NOT_ACTIVE_MEMBER' }), 'grant')).toBe('not-active-member')
    expect(accessFailure(await problem(422, { errorCode: 'INVALID_EXPIRY' }), 'grant')).toBe('invalid-expiry')
    expect(accessFailure(await problem(403), 'grant')).toBe('forbidden')
    expect(accessFailure(await problem(503), 'grant')).toBe('unavailable')
    expect(accessFailure(new Error('x'), 'revoke')).toBe('unavailable')
  })
})

describe('composition', () => {
  it('uses the fixture by default and IAM when switched', async () => {
    expect(tenderServices.access).toBe(fixtureTenderAccess)
    expect(createTenderAccess()).toBe(fixtureTenderAccess)
    const get = vi.fn(async () => ({ data: { entries: [] } }))
    const api = createTenderAccess({ adapter: 'api', client: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } as never, tenantId: () => 't1' })
    expect(api.live).toBe(true)
    await api.list('tnd')
    expect(get).toHaveBeenCalledWith('/v1/tenants/:id/tenders/:tender_id/acl', expect.objectContaining({ params: { id: 't1', tender_id: 'tnd' } }))
    await expect(createTenderAccess({ adapter: 'api', client: { get } as never }).list('tnd')).rejects.toThrow('no tenant ID')
  })
})
