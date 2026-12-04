// The Stages page on the Execution API: each Stage shows the joined runs whose business key is its id.
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { parseProblemResponse, typeForStatus } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { registerNavigator } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { describe, expect, it, vi } from 'vitest'
import type { StageRun } from '../../../src/domain/entities/stage-run'
import type { WorkflowReadServices } from '../../../src/presentation/features/workflow/services'
import StagesPage from '../../../src/presentation/pages/tender/StagesPage'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'
import { MOCK_STAGES } from '../../../src/infrastructure/api/tender-fixtures'
import { fixtureStageStart } from '../../../src/infrastructure/api/fixture-workflow'
import { startPlatform } from '../../fixtures/platform'

const stage = (id: string, name: string) => ({ ...MOCK_STAGES[3]!, id, stageName: name, stageState: 'In progress' as const })
const base = (over: Partial<StageRun>): StageRun => ({
  id: 'r', workflowId: 'w', workflowVersionId: 'v', businessKey: 'a', status: 'RUNNING', currentNodeKeys: ['n1'], savedNodeKeys: [],
  startedBy: { userId: 'u' }, startedAt: '2026-11-01T00:00:00Z', recordVersion: 1, tasks: [], ...over,
})

function services(listRuns: () => Promise<StageRun[]>, over: Partial<WorkflowReadServices['runs']> = {}, known: { userId: string; displayName: string }[] = []): WorkflowReadServices {
  return {
    joinRuns: true,
    workspace: '/t/test', basePath: '/t/test',
    events: { subscribe: () => () => undefined },
    start: fixtureStageStart,
    runs: {
      listRuns,
      getRun: async (id) => (await listRuns()).find((r) => r.id === id)!,
      listTaskAssignees: async () => [],
      listEvents: async () => ({ events: [] }),
      ...over,
    },
    catalog: {
      listActiveWorkflows: async () => [],
      getVersionNodes: async () => Promise.reject(new Error('down')),
      getVersionBpmn: async () => '<x/>',
    },
    people: { departmentMembers: async () => [], levelLabels: async () => [], users: async () => ({ users: known, missing: [] }) },
  }
}

const render = (workflow: WorkflowReadServices) => {
  const platform = startPlatform()
  return renderPage(<StagesPage />, { repository: fakeRepository({ stages: () => [stage('a', 'Alpha'), stage('b', 'Beta')] }), workflow, wrapper: platform.Wrapper })
}

describe('StagesPage on the Execution API', () => {
  it('shows each Stage its own run, with "Details unavailable" when the version or workflow cannot be read, and earlier runs', async () => {
    render(
      services(async () => [
        base({ id: 'live', businessKey: 'a', status: 'DEGRADED', events: [] }),
        base({ id: 'old', businessKey: 'a', status: 'TERMINATED', startedAt: '2026-10-01T00:00:00Z' }),
        base({ id: 'done', businessKey: 'b', status: 'COMPLETED' }),
      ]),
    )
    expect(await screen.findAllByText('Needs attention')).not.toHaveLength(0)
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Details unavailable').length).toBeGreaterThan(0)
  })

  it('shows a loading note, then names the failed steps of a degraded run and the people on the open step', async () => {
    const live = base({
      id: 'live', businessKey: 'b', status: 'DEGRADED', currentNodeKeys: ['n1'],
      tasks: [{ id: 't', nodeKey: 'n1', status: 'READY', assigneeMode: 'single', assigneeCount: 1, recordVersion: 1, assignees: [{ userId: 'x' }, { userId: 'y', name: 'Ada' }] }],
      events: [{ id: 'e', instanceId: 'live', eventType: 'INSTANCE_DEGRADED', nodeKey: 'n9', payload: {}, occurredAt: '2026-11-02T00:00:00Z' }],
      workflowName: 'Review', versionNumber: 2,
    })
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    render(services(async () => (await held, [live]), { listTaskAssignees: async () => ['x', 'y'], listEvents: async () => ({ events: live.events! }) }, [{ userId: 'y', displayName: 'Ada' }]))
    expect(await screen.findByText('Loading workflow runs…')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByText('Loading workflow runs…')).not.toBeInTheDocument())
    screen.getAllByRole('button', { name: 'Manage' })[1]!.click()
    expect(await screen.findByText('Review, version 2')).toBeInTheDocument()
    expect(screen.getByText('Unknown user, Ada')).toBeInTheDocument()
    expect(screen.getByText(/Failed steps: n9\./)).toBeInTheDocument()
  })

  it('reads a 403 as no access and any other failure as unavailable, keeping the Stage names', async () => {
    const failing = (status: number) => async (): Promise<StageRun[]> => {
      throw await parseProblemResponse(mockProblem(typeForStatus(status)!))
    }
    const first = render(services(failing(403)))
    expect(await screen.findByText("You don't have access to this tender's workflow runs.")).toBeInTheDocument()
    expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0)
    first.unmount()
    render(services(failing(503)))
    expect(await screen.findByText(/Workflow runs are unavailable right now/)).toBeInTheDocument()
  })
})

describe('the run progress panel', () => {
  const nodes = ['n1', 'n2', 'n3'].map((k) => ({ nodeKey: `D/${k}`, nodeId: k, name: `Step ${k}`, stageType: 'review', roleLevel: 'x', departmentLabel: 'D', defaultUserIds: [] }))
  const live = (over: Partial<StageRun> = {}) =>
    base({
      id: 'live', businessKey: 'b', currentNodeKeys: ['D/n2'], workflowName: 'Review', versionNumber: 2,
      tasks: [
        { id: 't1', nodeKey: 'D/n1', status: 'COMPLETED', assigneeMode: 'single', assigneeCount: 1, recordVersion: 1, assignees: [] },
        { id: 't2', nodeKey: 'D/n2', status: 'IN_PROGRESS', assigneeMode: 'single', assigneeCount: 1, recordVersion: 1, assignees: [] },
      ],
      ...over,
    })
  const withXml = (runs: StageRun[], xml: () => Promise<string>): WorkflowReadServices => {
    const s = services(async () => runs, { listTaskAssignees: async () => [] })
    return { ...s, catalog: { ...s.catalog, getVersionNodes: async () => ({ versionId: 'v', versionNumber: 2, nodes, waits: [] }), getVersionBpmn: xml } }
  }

  it('lists each step with its state and opens the open task in the dashboard through the shell', async () => {
    const navigator = vi.fn()
    render(withXml([live()], async () => '<not-bpmn/>'))
    registerNavigator(navigator)
    ;(await screen.findAllByRole('button', { name: 'Manage' }))[1]!.click()
    expect((await screen.findAllByText('Step n1')).length).toBeGreaterThan(0)
    expect(screen.getByText('Done')).toBeInTheDocument()
    expect(screen.getByText('Current')).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open task' }))
    expect(navigator.mock.calls[0]!.slice(0, 2)).toEqual(['dashboard', '/t/test/dashboard?task=t2'])
  })

  it('says the graph could not be drawn when the version\'s BPMN cannot be read or parsed, and keeps the list', async () => {
    render(withXml([live()], async () => Promise.reject(new Error('down'))))
    ;(await screen.findAllByRole('button', { name: 'Manage' }))[1]!.click()
    expect(await screen.findByText('The progress graph could not be drawn. The steps are listed below.')).toBeInTheDocument()
    expect(screen.getAllByText('Step n3').length).toBeGreaterThan(0)
  })

  it('says "Details unavailable" instead of a graph when the version\'s steps are unknown', async () => {
    const s = withXml([live()], async () => '<x/>')
    render({ ...s, catalog: { ...s.catalog, getVersionNodes: async () => Promise.reject(new Error('down')) } })
    ;(await screen.findAllByRole('button', { name: 'Manage' }))[1]!.click()
    expect((await screen.findAllByText('Details unavailable')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Run progress')).not.toBeInTheDocument()
  })
})

describe('freshness', () => {
  function withSource(listRuns: () => Promise<StageRun[]>) {
    const handlers = new Set<(e?: { subjectId?: string; instanceId?: string }) => void>()
    const unsubscribed = vi.fn()
    const s = services(listRuns, { getRun: async () => base({ id: 'r1', businessKey: 'a' }) })
    const source: WorkflowReadServices = {
      ...s,
      events: { subscribe: (cb) => (handlers.add(cb), () => (handlers.delete(cb), unsubscribed())) },
    }
    return { source, handlers, unsubscribed, fire: (e?: { subjectId?: string; instanceId?: string }) => handlers.forEach((h) => h(e)) }
  }

  it('re-reads the runs on a poll tick and on an event about this tender or one of its runs, ignores another tender\'s, and stops on unmount', async () => {
    const listRuns = vi.fn(async () => [base({ id: 'r1', businessKey: 'a' })])
    const { source, handlers, unsubscribed, fire } = withSource(listRuns)
    const view = render(source)
    await waitFor(() => expect(listRuns).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(handlers.size).toBe(1))

    fire()
    await waitFor(() => expect(listRuns).toHaveBeenCalledTimes(2))
    fire({ subjectId: 'tnd-other', instanceId: 'other-run' })
    await new Promise((r) => setTimeout(r, 30))
    expect(listRuns).toHaveBeenCalledTimes(2)
    fire({ subjectId: 'tnd-1001' })
    await waitFor(() => expect(listRuns).toHaveBeenCalledTimes(3))
    fire({ instanceId: 'r1' })
    await waitFor(() => expect(listRuns).toHaveBeenCalledTimes(4))

    view.unmount()
    expect(unsubscribed).toHaveBeenCalled()
    expect(handlers.size).toBe(0)
  })
})
