// Renders one workspace page with a fake TenderRepository and a recording TenderTelemetry, under
// the same `:tenderId` outlet context TenderWorkspaceLayout gives it. Lets a test choose the rows
// a page sees (empty lists, missing optional fields) without touching the fixture module.
import type { ComponentType, ReactElement, ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import type { TenderDetail } from '../../src/domain/entities/tender'
import type { LoadOutcome, LoadResource, TenderTelemetry } from '../../src/domain/events/tender-events'
import type { TenderAccessPort } from '../../src/domain/repositories/tender-access-port'
import type { TenderRepository } from '../../src/domain/repositories/tender-repository'
import { createFixtureLlm } from '../../src/infrastructure/api/fixture-llm'
import type { LlmPort } from '../../src/domain/repositories/llm-port'
import { fixtureTenderRepository } from '../../src/infrastructure/api/fixture-tender-repository'
import { getTenderDetail } from '../../src/infrastructure/api/tender-fixtures'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TenderServicesProvider } from '../../src/presentation/features/tender/services'
import { WorkflowServicesProvider, type WorkflowReadServices } from '../../src/presentation/features/workflow/services'

/** A stable snapshot: the port promises the same object until the next write (useSyncExternalStore needs it). */
const NO_PATCHES = {}

/** The fixture adapter's reads, with no stored edits and writes that go nowhere. Override any method. */
export function fakeRepository(over: Partial<TenderRepository> = {}): TenderRepository {
  return {
    ...fixtureTenderRepository,
    savePatch: () => {},
    readPatches: () => NO_PATCHES,
    subscribePatches: () => () => {},
    readRows: () => undefined,
    saveRows: () => {},
    ...over,
  }
}

export function recordingTelemetry() {
  const loadFinished = vi.fn()
  return {
    recordAction: vi.fn(),
    recordStepUpRequired: vi.fn(),
    /** Each load reports here: `loadFinished(resource, outcome)`. */
    loadFinished,
    loadStarted: vi.fn((resource: LoadResource) => (outcome: LoadOutcome) => loadFinished(resource, outcome)),
    llmCallStarted: vi.fn(() => () => {}),
  } satisfies TenderTelemetry & { loadFinished: unknown }
}

export function tenderDetail(id = 'tnd-1001', over: Partial<TenderDetail> = {}): TenderDetail {
  return { ...getTenderDetail(id)!, ...over }
}

function withWorkflow(children: ReactElement, workflow?: WorkflowReadServices) {
  return workflow ? <WorkflowServicesProvider services={workflow}>{children}</WorkflowServicesProvider> : children
}

/** Renders `page` at /<tender.id> with the outlet context the workspace layout provides. */
export function renderPage(
  page: ReactElement,
  o: {
    repository?: TenderRepository
    tender?: TenderDetail
    telemetry?: TenderTelemetry
    /** IAM's grants port; without it the page keeps the repository's fixture grants. */
    access?: TenderAccessPort
    /** R&G's port; without it the fixture adapter answers. */
    llm?: LlmPort
    /** Render the page at a nested route under `/:tenderId` instead of its index (`path` as in the router, `location` as visited). */
    route?: { path: string; location: string }
    /** Workflow read ports; without them the page keeps the runs the repository gives each Stage. */
    workflow?: WorkflowReadServices
    /** The SDK's PlatformProvider (createTestPlatform's Wrapper), for session-aware hooks such as useStepUp. */
    wrapper?: ComponentType<{ children: ReactNode }>
  } = {},
) {
  const repository = o.repository ?? fakeRepository()
  const telemetry = o.telemetry ?? recordingTelemetry()
  const tender = o.tender ?? tenderDetail()
  const view = render(
    <MemoryRouter initialEntries={[o.route ? `/${tender.id}/${o.route.location}` : `/${tender.id}`]}>
      <TenderServicesProvider services={{ repository, telemetry, llm: o.llm ?? createFixtureLlm(), ...(o.access ? { access: o.access } : {}) }}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          {withWorkflow(
            <Routes>
              <Route path="/:tenderId" element={<Outlet context={{ tender }} />}>
                {o.route ? <Route path={o.route.path} element={page} /> : <Route index element={page} />}
              </Route>
            </Routes>,
            o.workflow,
          )}
        </QueryClientProvider>
      </TenderServicesProvider>
    </MemoryRouter>,
    o.wrapper ? { wrapper: o.wrapper } : {},
  )
  return { ...view, repository, telemetry, tender }
}
