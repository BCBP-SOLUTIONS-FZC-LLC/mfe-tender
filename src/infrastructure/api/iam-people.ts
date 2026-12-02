// IAM reads for the Stages screens over the SDK ApiClient: P-9 (department members), P-12 (level labels) and
// `POST /users:batch`. The tenant id in a path comes from the session context and must equal the token's.
import type { PeoplePort } from '../../domain/repositories/workflow-ports'
import { requireTenant, withSignal, type ApiScope } from './scope'
import { toDepartmentMembers, toLevelLabels, toPersonBatch } from './workflow-mappers'

/**
 * The SDK's route-template parser reads any `:name` as a path parameter, so `/users:batch` is parsed as `/users`
 * plus a parameter `:batch`. Passing the literal `:batch` as that parameter sends `/api/v1/users%3Abatch`, which a
 * server that decodes the path before routing serves (mfe-admin's finding, its LLD §15 #18).
 */
const BATCH_PARAMS = { batch: ':batch' } as const

export function createPeopleAdapter(scope: ApiScope): PeoplePort {
  const { client } = scope
  const sig = withSignal
  return {
    async departmentMembers(departmentId, signal) {
      const res = await client.get('/v1/tenants/:id/departments/:dept_id/members', { params: { id: requireTenant(scope), dept_id: departmentId }, ...sig(signal) })
      return toDepartmentMembers(res.data)
    },
    async levelLabels(signal) {
      const res = await client.get('/v1/tenants/:id/roles', { params: { id: requireTenant(scope) }, ...sig(signal) })
      return toLevelLabels(res.data)
    },
    async users(ids, signal) {
      if (ids.length === 0) return { users: [], missing: [] }
      if (ids.length > 200) throw new RangeError('POST /users:batch takes at most 200 ids per call')
      const res = await client.post('/v1/users:batch', { params: BATCH_PARAMS, body: { ids: [...ids] }, ...sig(signal) })
      return toPersonBatch(res.data)
    },
  }
}
