import { createApiClient, type ApiClient } from '@bcbp-solutions-fzc-llc/frontend-sdk/http'
import { fixtureTenderRepository } from '../../infrastructure/api/fixture-tender-repository'
import { fixtureEventSource, fixturePeople, fixtureStageStart, fixtureWorkflowCatalog, fixtureWorkflowRuns } from '../../infrastructure/api/fixture-workflow'
import { createPeopleAdapter } from '../../infrastructure/api/iam-people'
import { createPollingEventSource } from '../../infrastructure/api/polling-event-source'
import { createWorkflowCatalogAdapter } from '../../infrastructure/api/workflow-definition'
import { createWorkflowRunAdapter } from '../../infrastructure/api/workflow-execution'
import type { ApiScope } from '../../infrastructure/api/scope'
import { tenderTelemetry } from '../../infrastructure/telemetry/metrics'
import type { TenderTelemetry } from '../../domain/events/tender-events'
import type { TenderRepository } from '../../domain/repositories/tender-repository'
import type { PeoplePort, RunEventSource, StageStartPort, WorkflowCatalogPort, WorkflowRunPort } from '../../domain/repositories/workflow-ports'
import { APP_ID } from '../../shared/constants/app'

/** The repository this remote uses. Swap the adapter here when a tenders API exists. */
export const tenderRepository: TenderRepository = fixtureTenderRepository

/** The adapters presentation is given, through TenderServicesProvider in app/routes/index.tsx. */
export const tenderServices: { repository: TenderRepository; telemetry: TenderTelemetry } = {
  repository: tenderRepository,
  telemetry: tenderTelemetry,
}

export type WorkflowServices = {
  /** True when the runs come from the Execution API, so the Stages page joins them; false for fixtures. */
  joinRuns: boolean
  catalog: WorkflowCatalogPort
  runs: WorkflowRunPort
  start: StageStartPort
  people: PeoplePort
  events: RunEventSource
}

/** Which adapter each Workflow port uses. Each switches on its own; the start port has no API adapter yet. */
export type WorkflowAdapterChoice = { catalog: 'fixture' | 'api'; runs: 'fixture' | 'api'; people: 'fixture' | 'api'; events: 'fixture' | 'polling' }

/** Fixtures until Tender's routes and the web-shell permissions exist (LLD §15 items 15, 16). */
export const WORKFLOW_ADAPTERS: WorkflowAdapterChoice = { catalog: 'fixture', runs: 'fixture', people: 'fixture', events: 'fixture' }

/**
 * An ApiClient made on first use: createApiClient reads the runtime config, which the shell (or the standalone
 * start-up) loads before the first call, not before this module is imported.
 */
export function lazyApiClient(make: () => ApiClient = () => createApiClient({ mfe: APP_ID })): ApiClient {
  let client: ApiClient | undefined
  const real = () => (client ??= make())
  return {
    get: (template, o) => real().get(template, o),
    post: (template, o) => real().post(template, o),
    put: (template, o) => real().put(template, o),
    patch: (template, o) => real().patch(template, o),
    delete: (template, o) => real().delete(template, o),
  }
}

export type WorkflowCompositionOptions = {
  adapters?: WorkflowAdapterChoice
  client?: ApiClient
  /** The workspace's tenant id (IAM paths), read at call time; undefined before the session context loads. */
  tenantId?: () => string | undefined
}

export function createWorkflowServices(o: WorkflowCompositionOptions = {}): WorkflowServices {
  const choice = o.adapters ?? WORKFLOW_ADAPTERS
  const scope: ApiScope = { client: o.client ?? lazyApiClient(), tenantId: o.tenantId ?? (() => undefined) }
  return {
    joinRuns: choice.runs === 'api',
    catalog: choice.catalog === 'api' ? createWorkflowCatalogAdapter(scope) : fixtureWorkflowCatalog,
    runs: choice.runs === 'api' ? createWorkflowRunAdapter(scope) : fixtureWorkflowRuns,
    start: fixtureStageStart,
    people: choice.people === 'api' ? createPeopleAdapter(scope) : fixturePeople,
    events: choice.events === 'polling' ? createPollingEventSource() : fixtureEventSource,
  }
}

export const workflowServices: WorkflowServices = createWorkflowServices()
