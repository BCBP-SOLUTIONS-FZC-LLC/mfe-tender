// The real routes over the real Workflow and IAM adapters and the real SDK client, against a fake backend behind
// `fetch` (test/fixtures/fake-workflow-backend.ts): a DEGRADED run, a paused run with its initiator, a 403 on a run's
// activity, joins that fail (a version's steps, a name, a task's assignees), the start preview, and what must never be
// sent (no POST /instances, no identity header).
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createApiClient } from '@bcbp-solutions-fzc-llc/frontend-sdk/http'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWorkflowServices } from '../../src/app/providers/composition'
import { TenderRoutes } from '../../src/app/routes'
import { installFakeWorkflowBackend, TENANT } from '../fixtures/fake-workflow-backend'
import { startPlatform } from '../fixtures/platform'

function mount(path: string) {
  const platform = startPlatform()
  const backend = installFakeWorkflowBackend()
  const workflow = createWorkflowServices({
    adapters: { catalog: 'api', runs: 'api', people: 'api', events: 'fixture' },
    client: createApiClient({ mfe: 'tenders' }),
    tenantId: () => TENANT,
  })
  render(
    <MemoryRouter basename="/t/demo" initialEntries={[path]}>
      <Routes>
        <Route path="/tenders/*" element={<TenderRoutes userLabel="Ada" workflow={workflow} />} />
      </Routes>
    </MemoryRouter>,
    { wrapper: platform.Wrapper },
  )
  return backend
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('C7 and C7a on the Workflow and IAM APIs', { timeout: 30_000 }, () => {
  it('shows each Stage\'s engine status, the degraded run\'s failed step and people (one unnamed), and "Details unavailable" where a version\'s steps are gone', async () => {
    mount('/t/demo/tenders/tnd-1001/stages')
    expect((await screen.findAllByText('Needs attention')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Paused').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0)
    // Drafting (selected by default) is the degraded run: workflow, failed step, the people on the open step.
    expect(await screen.findByText('Flow review, version 3')).toBeInTheDocument()
    expect(await screen.findByText(/Failed steps: Review\./)).toBeInTheDocument()
    expect(await screen.findByText('Unknown user, Ada Lovelace')).toBeInTheDocument()
    // Qualification's run is pinned to a version whose steps are gone.
    fireEvent.click((await screen.findAllByRole('button', { name: 'Manage' }))[0]!)
    expect((await screen.findAllByText('Details unavailable')).length).toBeGreaterThan(0)
  })

  it('shows a paused run\'s reason from its INSTANCE_PAUSED event', async () => {
    mount('/t/demo/tenders/tnd-1001/stages')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Manage' }))[1]!)
    expect(await screen.findByText('Paused: Client hold')).toBeInTheDocument()
  })

  it('lists a run\'s activity with the system and named actors, and reads a 403 as "You don\'t have access"', async () => {
    mount('/t/demo/tenders/tnd-1001/stages/st-3/activity')
    expect(await screen.findByText('A parallel branch failed')).toBeInTheDocument()
    expect(screen.getByText('Task created')).toBeInTheDocument()
    expect(screen.getAllByText(/System/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Step: Review').length).toBeGreaterThan(0)
  })

  it('reads a 403 on a run\'s activity as "You don\'t have access"', async () => {
    mount('/t/demo/tenders/tnd-1001/stages/st-1/activity')
    expect(await screen.findByText("You don't have access to this run's activity.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('previews a start without starting anything: valid workflows only, steps with the tenant\'s level label, default people, waits, the Change picker; and sends no POST /instances and no identity header', async () => {
    const { calls } = mount('/t/demo/tenders/tnd-1001/stages')
    fireEvent.change(await screen.findByLabelText('Workflow'), { target: { value: 'w-ok' } })
    expect(screen.queryByRole('option', { name: /Flow bad/ })).not.toBeInTheDocument()
    expect(screen.getByText('Flow bad')).toBeInTheDocument()
    expect((await screen.findAllByText(/Drafting dept, Manager/)).length).toBeGreaterThan(0)
    expect(await screen.findByText('Default: Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Waits for an outside answer: withdraw')).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Change' })[1]!)
    const picker = await screen.findByLabelText('Person for Review')
    await waitFor(() => expect([...picker.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Use the default', 'Ada Lovelace', 'Bob Stone']))
    fireEvent.change(picker, { target: { value: 'u-bob' } })
    expect(await screen.findByText('Changed to Bob Stone')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start workflow' }))
    expect(screen.getByText(/not sent to the workflow engine\)\. Steps given to someone else: 1\./)).toBeInTheDocument()

    expect(calls.filter((c) => c.method !== 'GET' && !c.path.endsWith('/users:batch'))).toEqual([])
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/v1/instances')).toBe(false)
    for (const c of calls) for (const h of c.headers.keys()) expect(h).not.toMatch(/^x-(user|tenant|department|roles?)/i)
  })
})
