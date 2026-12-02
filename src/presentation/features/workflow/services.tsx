import { createContext, useContext, type ReactNode } from 'react'
import type { PeoplePort, RunEventSource, StageStartPort, WorkflowCatalogPort, WorkflowRunPort } from '../../../domain/repositories/workflow-ports'

/** What the Stages pages are handed for the Workflow reads (app/providers/composition.ts). */
export type WorkflowReadServices = {
  runs: WorkflowRunPort
  catalog: WorkflowCatalogPort
  people: PeoplePort
  events: RunEventSource
  /** Only the fixture starts a run until Tender's start route exists: `live` is false. */
  start: StageStartPort
  /** False while the runs are fixtures: the Stages page then keeps the runs the repository gave each Stage. */
  joinRuns: boolean
  /** The workspace the caches belong to (the router basename), part of every query key. */
  workspace: string
  /** The path prefix for links to other apps (`/t/<slug>`; empty standalone, where there is no workspace). Never used as a cache key. */
  basePath: string
}

const WorkflowServicesContext = createContext<WorkflowReadServices | null>(null)

export function WorkflowServicesProvider({ services, children }: { services: WorkflowReadServices; children: ReactNode }) {
  return <WorkflowServicesContext.Provider value={services}>{children}</WorkflowServicesContext.Provider>
}

/** The Workflow read ports, or null when no provider is mounted (the fixture-only path). */
export function useWorkflowServices(): WorkflowReadServices | null {
  return useContext(WorkflowServicesContext)
}
