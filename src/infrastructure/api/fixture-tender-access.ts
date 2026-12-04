// In-memory TenderAccessPort for tests and the default composition. `live` is false, so the Access page keeps its
// repository-backed grants (edits persist in SDK storage); this adapter only stands in for IAM where a port is needed.
import type { AccessGrant } from '../../domain/entities/tender'
import type { TenderAccessPort } from '../../domain/repositories/tender-access-port'
import { MOCK_ACCESS } from './tender-fixtures'

const MEMBERS = [
  { userId: 'u-john-adams', displayName: 'John Adams' },
  { userId: 'u-mary-wilson', displayName: 'Mary Wilson' },
  { userId: 'u-legal-director', displayName: 'Legal Director' },
]

export function createFixtureTenderAccess(): TenderAccessPort {
  let grants: AccessGrant[] = MOCK_ACCESS.map((g, i) => ({ ...g, userId: MEMBERS[i]!.userId, recordVersion: 1 }))
  return {
    live: false,
    list: async () => grants.map((g) => ({ ...g })),
    async grant(_tenderId, request) {
      if (grants.some((g) => g.userId === request.userId)) throw new Error('this user already has access')
      const member = MEMBERS.find((m) => m.userId === request.userId)
      grants = [...grants, { id: `acc-${grants.length + 1}`, user: member?.displayName ?? request.userId, userId: request.userId, level: request.level, grantor: 'Tender Director', reason: request.reason ?? '', expiresAt: request.expiresAt ?? 'Never', recordVersion: 1 }]
    },
    async revoke(_tenderId, grant) {
      grants = grants.filter((g) => !(g.userId === grant.userId && g.recordVersion === grant.recordVersion))
    },
    members: async () => MEMBERS.map((m) => ({ ...m })),
  }
}

export const fixtureTenderAccess: TenderAccessPort = createFixtureTenderAccess()
