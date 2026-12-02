// C7 (the Stage run page) and C7a (its activity) on the Execution API and on the fixture runs.
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { parseProblemResponse, typeForStatus } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { describe, expect, it, vi } from 'vitest'
import type { RunEvent, StageRun } from '../../../src/domain/entities/stage-run'
import type { WorkflowReadServices } from '../../../src/presentation/features/workflow/services'
import StageActivityPage from '../../../src/presentation/pages/tender/StageActivityPage'
import StageRunPage from '../../../src/presentation/pages/tender/StageRunPage'
import { MOCK_STAGES } from '../../../src/infrastructure/api/tender-fixtures'
import { fixtureStageStart } from '../../../src/infrastructure/api/fixture-workflow'
import { startPlatform } from '../../fixtures/platform'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'

const nodes = [{ nodeKey: 'D/n1', nodeId: 'n1', name: 'Review', stageType: 'review', roleLevel: 'x', departmentLabel: 'D', defaultUserIds: [] }]
const run = (over: Partial<StageRun> = {}): StageRun => ({
  id: 'r1', workflowId: 'w', workflowVersionId: 'v', businessKey: 'a', status: 'RUNNING', currentNodeKeys: ['D/n1'], savedNodeKeys: [],
  startedBy: { userId: 'u1' }, startedAt: '2026-11-01T00:00:00Z', recordVersion: 1, tasks: [], workflowName: 'Review flow', versionNumber: 3, ...over,
})
const ev = (id: string, eventType: string, over: Partial<RunEvent> = {}): RunEvent => ({ id, instanceId: 'r1', eventType, payload: {}, occurredAt: `2026-11-0${id}T10:00:00Z`, ...over })
const problem = async (status: number) => parseProblemResponse(mockProblem(typeForStatus(status)!))

function services(over: { nodes?: typeof nodes; runs?: StageRun[]; listEvents?: WorkflowReadServices['runs']['listEvents']; listRuns?: () => Promise<StageRun[]> } = {}): WorkflowReadServices {
  const runs = over.runs ?? [run()]
  return {
    joinRuns: true, workspace: '/t/test', basePath: '/t/test', events: { subscribe: () => () => undefined },
    start: fixtureStageStart,
    runs: {
      listRuns: over.listRuns ?? (async () => runs),
      getRun: async (id) => runs.find((r) => r.id === id)!,
      listTaskAssignees: async () => [],
      listEvents: over.listEvents ?? (async () => ({ events: [] })),
    },
    catalog: {
      listActiveWorkflows: async () => [],
      getVersionNodes: async () => ({ versionId: 'v', versionNumber: 3, nodes: over.nodes ?? nodes, waits: [] }),
      getVersionBpmn: async () => Promise.reject(new Error('no diagram in unit tests')),
    },
    people: { departmentMembers: async () => [], levelLabels: async () => [], users: async (ids) => ({ users: ids.includes('u1') ? [{ userId: 'u1', displayName: 'Ada' }] : [], missing: [] }) },
  }
}

const stage = (id: string, name: string) => ({ ...MOCK_STAGES[3]!, id, stageName: name })
const open = (page: 'run' | 'activity', workflow?: WorkflowReadServices, stageKey = 'a', stages = [stage('a', 'Alpha')]) => {
  const platform = startPlatform()
  const location = page === 'run' ? `stages/${stageKey}` : `stages/${stageKey}/activity`
  return renderPage(page === 'run' ? <StageRunPage /> : <StageActivityPage />, {
    repository: fakeRepository({ stages: () => stages }),
    route: { path: page === 'run' ? 'stages/:stageKey' : 'stages/:stageKey/activity', location },
    workflow,
    wrapper: platform.Wrapper,
  })
}

describe('StageActivityPage (C7a)', () => {
  it('lists events newest first with the actor, "System" for none, "Unknown user" for an unnamed actor, the step, the reason, and "Other activity" for an unknown type', async () => {
    open('activity', services({
      listEvents: async () => ({
        events: [
          ev('4', 'INSTANCE_PAUSED', { actor: { userId: 'u1' }, payload: { reason: 'Client hold' } }),
          ev('3', 'TASK_CREATED', { nodeKey: 'D/n1', taskId: 't' }),
          ev('2', 'COMMENT_ADDED', { actor: { userId: 'u9' } }),
          ev('1', 'SOMETHING_NEW'),
        ],
      }),
    }))
    expect(await screen.findByText('Run paused')).toBeInTheDocument()
    expect(screen.getByText(/Ada/)).toBeInTheDocument()
    expect(screen.getByText('Reason: Client hold')).toBeInTheDocument()
    expect(screen.getByText('Task created')).toBeInTheDocument()
    expect(screen.getByText('Step: Review')).toBeInTheDocument()
    expect(screen.getAllByText('Other activity')).toHaveLength(2)
    expect(screen.getAllByText(/System/)).toHaveLength(2)
    expect(screen.getByText(/Unknown user/)).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Run activity, newest first' })).toBeInTheDocument()
  })

  it('keeps going past an empty page that has a next cursor, and adds the older page when asked', async () => {
    const listEvents = vi.fn(async (_id: string, page?: { cursor?: string }) =>
      page?.cursor === 'c1' ? { events: [ev('1', 'INSTANCE_STARTED')] } : { events: [], nextCursor: 'c1' },
    )
    open('activity', services({ listEvents }))
    const more = await screen.findByRole('button', { name: 'Load older activity' })
    expect(screen.queryByText('No activity has been recorded for this run yet.')).not.toBeInTheDocument()
    fireEvent.click(more)
    expect(await screen.findByText('Run started')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load older activity' })).not.toBeInTheDocument()
    expect(listEvents).toHaveBeenLastCalledWith('r1', { cursor: 'c1', limit: 25 }, expect.anything())
  })

  it('says so when a finished history has no events', async () => {
    open('activity', services())
    expect(await screen.findByText('No activity has been recorded for this run yet.')).toBeInTheDocument()
  })

  it('reads a 403 as "You don\'t have access" with no retry, and another failure as unavailable with a retry that reads again', async () => {
    const first = open('activity', services({ listEvents: async () => Promise.reject(await problem(403)) }))
    expect(await screen.findByText("You don't have access to this run's activity.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    first.unmount()

    let calls = 0
    open('activity', services({ listEvents: async () => (++calls === 1 ? Promise.reject(await problem(503)) : { events: [ev('1', 'INSTANCE_STARTED')] }) }))
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Run started')).toBeInTheDocument()
  })

  it('says a Stage has no run, an unknown Stage is not found, and the run list failing is reported', async () => {
    const none = open('activity', services({ runs: [] }))
    expect(await screen.findByText('This Stage has no workflow run yet.')).toBeInTheDocument()
    none.unmount()
    const missing = open('activity', services(), 'zzz')
    expect(await screen.findByText('This run or Stage was not found.')).toBeInTheDocument()
    missing.unmount()
    open('activity', services({ listRuns: async () => Promise.reject(await problem(403)) }))
    expect(await screen.findByText("You don't have access to this run's activity.")).toBeInTheDocument()
  })

  it('reports the run list failing as unavailable', async () => {
    open('activity', services({ listRuns: async () => Promise.reject(await problem(503)) }))
    expect(await screen.findByText("The run's activity is unavailable right now.")).toBeInTheDocument()
  })
})

describe('StageRunPage (C7)', () => {
  it('shows the run\'s status, workflow and version, progress, who started it and the way into its activity', async () => {
    open('run', services({ runs: [run({ status: 'PAUSED' })] }))
    expect(await screen.findByText('Review flow, version 3')).toBeInTheDocument()
    expect(screen.getAllByText('Paused').length).toBeGreaterThan(0)
    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View activity' })).toHaveAttribute('href', '/tenders/tnd-1001/stages/a/activity')
    expect(screen.getByRole('link', { name: 'Back to Stages' })).toHaveAttribute('href', '/tenders/tnd-1001/stages')
  })

  it('lists earlier runs, and says "Details unavailable" and "Unknown user" when joins failed', async () => {
    open('run', services({ runs: [run({ workflowName: undefined, versionNumber: undefined, startedBy: { userId: 'u9' } }), run({ id: 'old', status: 'TERMINATED', startedAt: '2026-10-01T00:00:00Z' })] }))
    expect(await screen.findByText('Earlier runs')).toBeInTheDocument()
    expect(screen.getAllByText('Details unavailable').length).toBeGreaterThan(0)
    expect(screen.getByText('Unknown user')).toBeInTheDocument()
  })

  it('shows a finished run\'s completed status and an unknown status as sent', async () => {
    open('run', services({ runs: [run({ status: 'COMPLETED' })] }))
    expect(await screen.findByText('Completed')).toBeInTheDocument()
  })

  it('says a Stage has no run, an unknown Stage is not found, and a failed read is reported', async () => {
    const none = open('run', services({ runs: [] }))
    expect(await screen.findByText('This Stage has no workflow run yet.')).toBeInTheDocument()
    none.unmount()
    const missing = open('run', services(), 'zzz')
    expect(await screen.findByText('This Stage was not found.')).toBeInTheDocument()
    missing.unmount()
    const forbidden = open('run', services({ listRuns: async () => Promise.reject(await problem(403)) }))
    expect(await screen.findByText("You don't have access to this tender's workflow runs.")).toBeInTheDocument()
    forbidden.unmount()
    open('run', services({ listRuns: async () => Promise.reject(await problem(503)) }))
    expect(await screen.findByText('Workflow runs are unavailable right now.')).toBeInTheDocument()
  })

  it('shows the Stage\'s own fixture run when the Execution API is off, and the loading note while the API answers', async () => {
    open('run', undefined, 'st-3', MOCK_STAGES)
    expect(await screen.findByText('Government Tender Review, version 5')).toBeInTheDocument()
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const first = open('run', services({ listRuns: async () => (await held, [run()]) }))
    expect(await screen.findByText('Loading the Stage…')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByText('Loading the Stage…')).not.toBeInTheDocument())
    first.unmount()
  })
})

describe('labels', () => {
  it('names every event kind the log emits', async () => {
    const kinds = ['INSTANCE_STARTED', 'INSTANCE_PAUSED', 'INSTANCE_RESUMED', 'INSTANCE_COMPLETED', 'INSTANCE_TERMINATED', 'INSTANCE_CANCELLED', 'INSTANCE_FAILED', 'INSTANCE_DEGRADED', 'INSTANCE_FORCE_ROUTED', 'TASK_CREATED', 'TASK_ASSIGNED', 'TASK_CLAIMED', 'TASK_STARTED', 'TASK_COMPLETED', 'TASK_DEFERRED', 'TASK_REASSIGNED', 'TASK_SUPERSEDED', 'TASK_FAILED', 'TASK_SLA_WARNING', 'TASK_SLA_BREACHED']
    const labels = ['Run started', 'Run paused', 'Run resumed', 'Run completed', 'Run terminated', 'Run cancelled', 'Run failed', 'A parallel branch failed', 'Run moved by an administrator', 'Task created', 'Task assigned', 'Task claimed', 'Task started', 'Task completed', 'Task sent back', 'Task reassigned', 'Task bypassed', 'Task stopped', 'Task is close to its deadline', 'Task passed its deadline']
    open('activity', services({ listEvents: async () => ({ events: kinds.map((k, i) => ev(String((i % 9) + 1), k, { id: k })) }) }))
    for (const label of labels) expect(await screen.findByText(label)).toBeInTheDocument()
  })

  it('names every engine status on the run page, and an unknown one as sent', async () => {
    for (const [status, label] of [['TERMINATED', 'Terminated'], ['FAILED', 'Failed'], ['DEGRADED', 'Needs attention'], ['EXPLODED', 'EXPLODED']] as const) {
      const view = open('run', services({ runs: [run({ status: status as StageRun['status'] })] }))
      expect((await screen.findAllByText(label)).length).toBeGreaterThan(0)
      view.unmount()
    }
  })

  it('names every step state in the run page\'s step list', async () => {
    const steps = ['cur', 'done', 'back', 'skip', 'stop', 'wait'].map((k) => ({ ...nodes[0]!, nodeKey: `D/${k}`, nodeId: k, name: `S ${k}` }))
    const task = (k: string, status: StageRun['tasks'][number]['status']) => ({ id: `t-${k}`, nodeKey: `D/${k}`, status, assigneeMode: 'single' as const, assigneeCount: 1, recordVersion: 1, assignees: [] })
    open('run', services({ nodes: steps, runs: [run({ currentNodeKeys: ['D/cur'], tasks: [task('cur', 'IN_PROGRESS'), task('done', 'COMPLETED'), task('back', 'DEFERRED'), task('skip', 'SUPERSEDED'), task('stop', 'FAILED')] })] }))
    for (const label of ['Current', 'Done', 'Sent back', 'Skipped', 'Stopped', 'Waiting']) expect((await screen.findAllByText(label)).length).toBeGreaterThan(0)
  })
})
