// Renders one workspace page with a fake TenderRepository and a recording TenderTelemetry, under
// the same `:tenderId` outlet context TenderWorkspaceLayout gives it. Lets a test choose the rows
// a page sees (empty lists, missing optional fields) without touching the fixture module.
import type { ComponentType, ReactElement, ReactNode } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import type { TenderDetail } from '../../src/domain/entities/tender'
import type { LoadOutcome, LoadResource, TenderTelemetry } from '../../src/domain/events/tender-events'
import type { TenderRepository } from '../../src/domain/repositories/tender-repository'
import { fixtureTenderRepository } from '../../src/infrastructure/api/fixture-tender-repository'
import { getTenderDetail } from '../../src/infrastructure/api/tender-fixtures'
import { TenderServicesProvider } from '../../src/presentation/features/tender/services'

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
  } satisfies TenderTelemetry & { loadFinished: unknown }
}

export function tenderDetail(id = 'tnd-1001', over: Partial<TenderDetail> = {}): TenderDetail {
  return { ...getTenderDetail(id)!, ...over }
}

/** Renders `page` at /<tender.id> with the outlet context the workspace layout provides. */
export function renderPage(
  page: ReactElement,
  o: {
    repository?: TenderRepository
    tender?: TenderDetail
    telemetry?: TenderTelemetry
    /** The SDK's PlatformProvider (createTestPlatform's Wrapper), for session-aware hooks such as useStepUp. */
    wrapper?: ComponentType<{ children: ReactNode }>
  } = {},
) {
  const repository = o.repository ?? fakeRepository()
  const telemetry = o.telemetry ?? recordingTelemetry()
  const tender = o.tender ?? tenderDetail()
  const view = render(
    <MemoryRouter initialEntries={[`/${tender.id}`]}>
      <TenderServicesProvider services={{ repository, telemetry }}>
        <Routes>
          <Route path="/:tenderId" element={<Outlet context={{ tender }} />}>
            <Route index element={page} />
          </Route>
        </Routes>
      </TenderServicesProvider>
    </MemoryRouter>,
    o.wrapper ? { wrapper: o.wrapper } : {},
  )
  return { ...view, repository, telemetry, tender }
}
