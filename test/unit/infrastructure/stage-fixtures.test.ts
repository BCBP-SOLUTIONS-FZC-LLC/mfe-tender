import { describe, expect, it } from 'vitest'
import { failedBranches, pauseReason, runForStage, stageProgress } from '../../../src/domain/rules/stage-runs'
import { MOCK_STAGES } from '../../../src/infrastructure/api/tender-fixtures'

const runs = MOCK_STAGES.flatMap((s) => s.runs)
const stage = (id: string) => MOCK_STAGES.find((s) => s.id === id)!

describe('the fixture Stages cover every run state the screens draw', () => {
  it('has a run in each instance status', () => {
    expect(new Set(runs.map((r) => r.status))).toEqual(new Set(['COMPLETED', 'RUNNING', 'PAUSED', 'DEGRADED', 'FAILED', 'TERMINATED']))
  })

  it('has unique Stage keys and run ids', () => {
    expect(new Set(MOCK_STAGES.map((s) => s.id)).size).toBe(MOCK_STAGES.length)
    expect(new Set(runs.map((r) => r.id)).size).toBe(runs.length)
  })

  it('pauses one run as an admin and one as the system', () => {
    expect(pauseReason(stage('st-6').runs[0]!.events!)).toMatchObject({ initiator: 'admin', reason: 'Waiting for the client to confirm the scope' })
    expect(pauseReason(stage('st-7').runs[0]!.events!)).toMatchObject({ initiator: 'system' })
  })

  it('names the failed branch of the degraded run', () => {
    expect(failedBranches(stage('st-8').runs[0]!, stage('st-8').runs[0]!.events!)).toEqual(['legal'])
  })

  it('restarts one Stage: a live run and a terminated earlier one', () => {
    const { live, earlier } = runForStage(stage('st-10').runs, 'st-10')
    expect(live?.id).toBe('run-st-10-b')
    expect(earlier.map((r) => r.status)).toEqual(['TERMINATED'])
    expect(live!.tasks.some((t) => t.assigneeCount === 0)).toBe(true)
    expect(stageProgress(live!)).toBe(33)
  })
})
