// What the adapters do when the SDK refuses: storage that throws on every call (a blocked or
// signed-out store) and a meter that throws a non-Error. Neither may break the page.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const warn = vi.fn()

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/storage', () => ({
  storage: () => ({
    get: () => {
      throw new Error('storage unavailable')
    },
    set: () => {
      throw new Error('storage unavailable')
    },
    remove: () => {},
  }),
}))

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/metrics', () => ({
  getServiceMeter: () => {
    // A thrown string, not an Error: the adapter still has to log it once and carry on.
    throw 'no owning domain'
  },
}))

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/logging', async (original) => ({
  ...(await original<object>()),
  getLogger: () => ({ warn, info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}))

// test/setup.ts already loaded the real modules; load them again so they see the mocks.
vi.resetModules()
const edits = await import('../../../src/infrastructure/storage/tender-edits')
const metrics = await import('../../../src/infrastructure/telemetry/metrics')

describe('workspace storage that refuses every call', () => {
  beforeEach(() => edits.resetTenderEdits())

  it('starts empty instead of throwing', async () => {
    const { storage } = await import('@bcbp-solutions-fzc-llc/frontend-sdk/storage')
    expect(() => storage('tenders').get('tender.lists')).toThrow('storage unavailable')
    expect(edits.readList('anything')).toBeUndefined()
    expect(edits.readPatches()).toEqual({})
  })

  it('keeps writes in memory for this page view', () => {
    edits.writeList('rows', [1, 2])
    edits.patchTender('t-1', { assignedTo: 'Dana' })
    expect(edits.readList('rows')).toEqual([1, 2])
    expect(edits.readPatches()).toEqual({ 't-1': { assignedTo: 'Dana' } })
  })
})

describe('metrics without an owning domain', () => {
  it('drops the points and logs the reason once', () => {
    warn.mockClear()
    metrics.tenderTelemetry.recordAction('bid_decision', 'success')
    metrics.tenderTelemetry.recordStepUpRequired('bid_decision')
    metrics.recordAction('gap_resolve', 'failure')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('tender metrics disabled', { error: 'no owning domain' })
  })
})
