// The workflow picker and the start preview (C7, LLD §6.5): active workflows, steps with department, level and default
// people, a Change picker per step building override_map, outside waits, and a Start that says it is not live.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { registerNavigator } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { describe, expect, it, vi } from 'vitest'
import type { VersionNode } from '../../../src/domain/entities/stage-run'
import type { WorkflowSummary } from '../../../src/domain/entities/workflow'
import type { WorkflowReadServices } from '../../../src/presentation/features/workflow/services'
import { fixtureStageStart } from '../../../src/infrastructure/api/fixture-workflow'
import StagesPage from '../../../src/presentation/pages/tender/StagesPage'
import { MOCK_STAGES } from '../../../src/infrastructure/api/tender-fixtures'
import { startPlatform } from '../../fixtures/platform'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'

const wf = (id: string, name: string, over: Partial<WorkflowSummary> = {}): WorkflowSummary => ({ id, key: id, name, description: '', activeVersionId: `${id}-v`, activeVersionNumber: 2, hasDraft: false, isValid: true, ...over })
const node = (key: string, over: Partial<VersionNode> = {}): VersionNode => ({ nodeKey: `D/${key}`, nodeId: key, name: `Step ${key}`, stageType: 'review', roleLevel: 'reviewer', departmentLabel: 'Legal', iamDepartmentId: 'dept-1', defaultUserIds: ['u-default'], ...over })

type Over = {
  workflows?: () => Promise<WorkflowSummary[]>
  nodes?: VersionNode[]
  waits?: { key: string; kind: 'receive_task' | 'message_boundary'; message: string }[]
  planFails?: boolean
  members?: () => Promise<{ userId: string; level: 'preparator' | 'reviewer' | 'approver' }[]>
  labels?: () => Promise<{ code: string; displayName: string }[]>
}

function services(o: Over = {}): WorkflowReadServices {
  return {
    joinRuns: false, workspace: '/t/test', basePath: '/t/test', events: { subscribe: () => () => undefined }, start: fixtureStageStart,
    runs: { listRuns: async () => [], getRun: async () => Promise.reject(new Error('x')), listTaskAssignees: async () => [], listEvents: async () => ({ events: [] }) },
    catalog: {
      listActiveWorkflows: o.workflows ?? (async () => [wf('w1', 'Review flow'), wf('w2', 'Broken flow', { isValid: false })]),
      getVersionNodes: async (_w, v) => (o.planFails ? Promise.reject(new Error('down')) : { versionId: v, versionNumber: 2, nodes: o.nodes ?? [node('a'), node('b', { roleLevel: 'approver', iamDepartmentId: undefined, defaultUserIds: [] })], waits: o.waits ?? [] }),
      getVersionBpmn: async () => Promise.reject(new Error('no diagram')),
    },
    people: {
      departmentMembers: o.members ?? (async () => [{ userId: 'u-1', level: 'reviewer' }, { userId: 'u-2', level: 'approver' }]),
      levelLabels: o.labels ?? (async () => [{ code: 'reviewer', displayName: 'Manager' }]),
      users: async (ids) => ({ users: ids.filter((i) => i !== 'u-ghost').map((userId) => ({ userId, displayName: `Name ${userId}` })), missing: [] }),
    },
  }
}

const open = (o: Over = {}, stages = [{ ...MOCK_STAGES[3]!, id: 'a', stageName: 'Alpha', stageState: 'Not started' as const }]) => {
  const platform = startPlatform()
  const view = renderPage(<StagesPage />, { repository: fakeRepository({ stages: () => stages }), workflow: services(o), wrapper: platform.Wrapper })
  return view
}
const choose = async (id = 'w1') => fireEvent.change(await screen.findByLabelText('Workflow'), { target: { value: id } })

describe('the workflow picker', () => {
  it('lists the valid active workflows with their version, and shows an invalid one as needing attention with a link to the designer', async () => {
    open()
    await choose()
    expect(screen.getByRole('option', { name: 'Review flow, version 2' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Broken flow/ })).not.toBeInTheDocument()
    expect(screen.getByText('Broken flow')).toBeInTheDocument()
    const navigator = vi.fn()
    registerNavigator(navigator)
    fireEvent.click(screen.getByRole('button', { name: 'Open in designer' }))
    expect(navigator.mock.calls[0]!.slice(0, 2)).toEqual(['workflows', '/t/test/workflows/w2'])
  })

  it('says so while loading, when there are none, and when they cannot be read', async () => {
    let release: () => void = () => undefined
    const held = new Promise<void>((r) => (release = r))
    const first = open({ workflows: async () => (await held, []) })
    expect(await screen.findByText('Loading workflows…')).toBeInTheDocument()
    release()
    expect(await screen.findByText('There are no active workflows.')).toBeInTheDocument()
    first.unmount()
    open({ workflows: async () => Promise.reject(new Error('down')) })
    expect(await screen.findByText('Workflows could not be loaded, so none can be started right now.')).toBeInTheDocument()
  })
})

describe('the start preview', () => {
  it('shows each step with its department and the tenant\'s level label, the default people by name, and the outside waits', async () => {
    open({ waits: [{ key: 'k', kind: 'message_boundary', message: 'withdraw' }] })
    await choose()
    expect(await screen.findByText(/Legal, Manager/)).toBeInTheDocument()
    expect(await screen.findByText('Default: Name u-default')).toBeInTheDocument()
    expect(screen.getByText('No default person')).toBeInTheDocument()
    expect(screen.getByText('Waits for an outside answer: withdraw')).toBeInTheDocument()
    expect(screen.getByText('Starting is not live yet: nothing is sent to the workflow engine.')).toBeInTheDocument()
  })

  it('shows the level code as sent when the labels cannot be read, and an unnamed default person as unknown', async () => {
    open({ labels: async () => Promise.reject(new Error('down')), nodes: [node('a', { defaultUserIds: ['u-ghost'] })] })
    await choose()
    expect(await screen.findByText(/Legal, reviewer/)).toBeInTheDocument()
    expect(await screen.findByText('Default: Unknown user')).toBeInTheDocument()
  })

  it('offers only the department\'s people at the step\'s level, builds the change, resets it, and counts it on start', async () => {
    const view = open()
    await choose()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Change' }))[0]!)
    const picker = await screen.findByLabelText('Person for Step a')
    await waitFor(() => expect([...picker.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Use the default', 'Name u-1']))
    fireEvent.change(picker, { target: { value: 'u-1' } })
    expect(await screen.findByText('Changed to Name u-1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Use default' }))
    expect(await screen.findByText('Default: Name u-default')).toBeInTheDocument()
    fireEvent.change(await screen.findByLabelText('Person for Step a'), { target: { value: 'u-1' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Start workflow' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(screen.getByText(/Started Review flow on Alpha \(not sent to the workflow engine\)\. Steps given to someone else: 1\./)).toBeInTheDocument()
    expect(view.telemetry.recordAction).toHaveBeenCalledWith('stage_workflow_start', 'success')
  })

  it('says when a step\'s department is unknown, has nobody at the level, or its people cannot be read', async () => {
    open()
    await choose()
    expect(await screen.findByText('The department is unknown, so the person cannot be changed.')).toBeInTheDocument()
    cleanup()
    open({ members: async () => [{ userId: 'u-2', level: 'approver' }] })
    await choose()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Change' }))[0]!)
    expect(await screen.findByText('No eligible person in this department.')).toBeInTheDocument()
    cleanup()
    open({ members: async () => Promise.reject(new Error('down')) })
    await choose()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Change' }))[0]!)
    expect(await screen.findByText('People could not be loaded.')).toBeInTheDocument()
  })

  it('says when the steps cannot be loaded, and keeps Start disabled until a workflow and its steps are chosen', async () => {
    open({ planFails: true })
    expect(await screen.findByRole('button', { name: 'Start workflow' })).toBeDisabled()
    await choose()
    expect(await screen.findByText("The workflow's steps could not be loaded.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start workflow' })).toBeDisabled()
  })

  it('hides Change and Start from someone without start:workflows, even one who can update tenders', async () => {
    const platform = startPlatform({ permissions: ['read:tender', 'update:tender'] })
    renderPage(<StagesPage />, { repository: fakeRepository({ stages: () => [{ ...MOCK_STAGES[3]!, id: 'a', stageName: 'Alpha' }] }), workflow: services(), wrapper: platform.Wrapper })
    await choose()
    expect(await screen.findByText(/Legal, Manager/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start workflow' })).not.toBeInTheDocument()
  })
})
