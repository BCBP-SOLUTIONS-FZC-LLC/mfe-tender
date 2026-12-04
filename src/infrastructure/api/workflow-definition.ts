// Definition Service reads over the SDK ApiClient (Workflow Swagger, workflow-definition-service.yaml). Route
// templates start at /v1: the client adds the same-origin /api prefix. Param names match the Swagger's.
import type { WorkflowSummary } from '../../domain/entities/workflow'
import type { WorkflowCatalogPort } from '../../domain/repositories/workflow-ports'
import { withSignal, type ApiScope } from './scope'
import { toVersionBpmn, toVersionNodes, toWorkflowPage } from './workflow-mappers'

const PAGE_SIZE = 100

export function createWorkflowCatalogAdapter(scope: ApiScope): WorkflowCatalogPort {
  const { client } = scope
  const sig = withSignal

  /** Every workflow matching the filter: pages until the reported total is reached or a page is empty. */
  async function allPages(filter: Record<string, string>, signal?: AbortSignal) {
    const out: ReturnType<typeof toWorkflowPage>['workflows'] = []
    for (let page = 1; ; page++) {
      const res = await client.get('/v1/workflows', { query: { ...filter, page, limit: PAGE_SIZE }, ...sig(signal) })
      const body = toWorkflowPage(res.data)
      out.push(...body.workflows)
      if (body.workflows.length === 0 || out.length >= body.totalCount) return out
    }
  }

  return {
    async listActiveWorkflows(signal): Promise<WorkflowSummary[]> {
      const [active, invalid] = await Promise.all([allPages({ status: 'active' }, signal), allPages({ status: 'active', is_valid: 'false' }, signal)])
      const invalidIds = new Set(invalid.map((w) => w.id))
      return active.map((w) => ({ ...w, isValid: !invalidIds.has(w.id) }))
    },
    async getVersionNodes(workflowId, versionId, signal) {
      const res = await client.get('/v1/workflows/:id/versions/:version_id/nodes', { params: { id: workflowId, version_id: versionId }, ...sig(signal) })
      return toVersionNodes(res.data)
    },
    async getVersionBpmn(workflowId, versionId, signal) {
      const res = await client.get('/v1/workflows/:id/versions/:version_id', { params: { id: workflowId, version_id: versionId }, ...sig(signal) })
      return toVersionBpmn(res.data)
    },
  }
}
