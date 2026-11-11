// The fixture adapter behind TenderRepository, read through the query use cases the pages call.
// Copies are checked because a page edits what it is given, and must never edit the fixture.
import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import { describe, expect, it, vi } from 'vitest'
import {
  getSubmission,
  getTender,
  listActivity,
  listClarifications,
  listDecisions,
  listDeliverables,
  listDocuments,
  listGaps,
  listGrants,
  listIntake,
  listKtiFields,
  listRisks,
  listStages,
  listTenders,
  loadStoredIntake,
  storeIntake,
} from '../../../src/application/use-cases/tender'
import { fixtureTenderRepository as repo } from '../../../src/infrastructure/api/fixture-tender-repository'
import { readList, resetTenderEdits } from '../../../src/infrastructure/storage/tender-edits'
import { APP_ID } from '../../../src/shared/constants/app'

describe('fixture tender repository', () => {
  it('builds a detail for every listed tender, and null for an unknown id', () => {
    for (const tender of listTenders(repo)) {
      const detail = getTender(repo, tender.id)!
      expect(detail).toMatchObject({ id: tender.id, title: tender.title })
      // A restricted tender says who restricted it and when; an open one says neither.
      expect(Boolean(detail.restrictedAt && detail.restrictedBy)).toBe(Boolean(tender.restricted))
      expect(detail.evidenceGrade).toBe(tender.restricted ? 'B' : 'A')
      // Exactly one current step, unless every step is done.
      const current = detail.timeline.filter((step) => step.current)
      expect(current.length).toBe(detail.timeline.every((step) => step.done) ? 0 : 1)
    }
    expect(listTenders(repo).some((t) => t.restricted)).toBe(true)
    expect(listTenders(repo).some((t) => !t.restricted)).toBe(true)
    expect(getTender(repo, 'no-such-tender')).toBeNull()
  })

  it('hands out copies, so a page edit never reaches the fixture', () => {
    const lists = [
      () => listIntake(repo),
      () => listClarifications(repo),
      () => listDocuments(repo),
      () => listKtiFields(repo),
      () => listGrants(repo),
      () => listDecisions(repo),
      () => listGaps(repo),
    ]
    for (const list of lists) {
      const first = list() as { id: string }[]
      expect(first.length).toBeGreaterThan(0)
      first[0]!.id = 'edited'
      expect((list() as { id: string }[])[0]!.id).not.toBe('edited')
    }
    const stages = listStages(repo)
    stages[0]!.assignees.push('Someone new')
    expect(listStages(repo)[0]!.assignees).not.toContain('Someone new')
    const deliverables = listDeliverables(repo)
    deliverables[0]!.dependencies.push('dep-new')
    expect(listDeliverables(repo)[0]!.dependencies).not.toContain('dep-new')
  })

  it('reads risks, the submission record and activity as they are', () => {
    expect(listRisks(repo).length).toBeGreaterThan(0)
    expect(getSubmission(repo)).toMatchObject({ id: expect.any(String) })
    expect(listActivity(repo).length).toBeGreaterThan(0)
  })

  it('stores intake decisions in the workspace and reads them back', () => {
    expect(loadStoredIntake(repo)).toBeUndefined()
    const rows = listIntake(repo).slice(0, 1)
    storeIntake(repo, rows)
    expect(loadStoredIntake(repo)).toEqual(rows)
  })

  it('tells subscribers about a patch, and stops after unsubscribe', () => {
    const listener = vi.fn()
    const before = repo.readPatches()
    const stop = repo.subscribePatches(listener)
    repo.savePatch('tnd-1001', { assignedTo: 'Dana' })
    expect(listener).toHaveBeenCalledTimes(1)
    // A new object on every write, so useSyncExternalStore sees the change.
    expect(repo.readPatches()).not.toBe(before)
    expect(repo.readPatches()['tnd-1001']).toEqual({ assignedTo: 'Dana' })
    stop()
    repo.savePatch('tnd-1001', { assignedTo: 'Lee' })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('reads storage again when the tab is shown, so another tab\'s edits and clears are seen', () => {
    repo.savePatch('tnd-1001', { assignedTo: 'Dana' })
    const listener = vi.fn()
    const stop = repo.subscribePatches(listener)
    // Another tab clears the workspace (sign-out or workspace switch) and saves its own edit.
    storage(APP_ID).set('tender.patches', { 'tnd-1002': { assignedTo: 'Lee' } })
    expect(repo.readPatches()['tnd-1001']).toEqual({ assignedTo: 'Dana' })

    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(listener).not.toHaveBeenCalled()

    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(listener).toHaveBeenCalledTimes(1)
    expect(repo.readPatches()).toEqual({ 'tnd-1002': { assignedTo: 'Lee' } })
    visibility.mockRestore()
    stop()
  })

  it('ignores a stored list that is not an array', () => {
    storage(APP_ID).set('tender.lists', { broken: 'not rows' })
    resetTenderEdits()
    expect(readList('broken')).toBeUndefined()
  })
})
