// C16 on IAM's Tender ACL port (LLD §15 item 25): the grants, the active-member picker, optional expiry, revoke with
// the record_version read, the 409 and 422 answers, the `manage:tender-access` gate and the fixture path staying put.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { parseProblemResponse, typeForStatus, type ProblemDetails } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { mockProblem } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { describe, expect, it, vi } from 'vitest'
import AccessPage from '../../../src/presentation/pages/tender/AccessPage'
import type { AccessGrant } from '../../../src/domain/entities/tender'
import type { TenderAccessPort } from '../../../src/domain/repositories/tender-access-port'
import { addCalendarDays, todayCalendarDate } from '../../../src/shared/utilities/dates'
import { TENDER_ADMIN, startPlatform } from '../../fixtures/platform'
import { renderPage, recordingTelemetry } from '../../fixtures/workspace-pages'

const problem = (status: number, extra: Partial<ProblemDetails> = {}) => parseProblemResponse(mockProblem(typeForStatus(status)!, extra))
const MANAGER = [...TENDER_ADMIN, 'manage:tender-access'] as const
const today = todayCalendarDate()

function livePort(over: Partial<TenderAccessPort> = {}) {
  let grants: AccessGrant[] = [
    { id: 'g1', userId: 'u1', user: 'Ada Lovelace', level: 'Edit', grantor: 'Grace Hopper', reason: 'Lead', expiresAt: 'Never', recordVersion: 4 },
    { id: 'g2', userId: 'u2', user: 'Old Timer', level: 'View', grantor: 'Grace Hopper', reason: '', expiresAt: addCalendarDays(today, -5), recordVersion: 1 },
  ]
  const port = {
    live: true,
    list: vi.fn(async () => grants.map((g) => ({ ...g }))),
    grant: vi.fn(async () => undefined),
    revoke: vi.fn(async (_t: string, g: { userId: string }) => {
      grants = grants.filter((x) => x.userId !== g.userId)
    }),
    members: vi.fn(async () => [{ userId: 'u3', displayName: 'Alan Turing' }]),
    ...over,
  } satisfies TenderAccessPort
  return port
}

function open(access: TenderAccessPort, permissions: readonly `${string}:${string}`[] = MANAGER, telemetry = recordingTelemetry()) {
  const { Wrapper } = startPlatform({ permissions })
  renderPage(<AccessPage />, { access, wrapper: Wrapper, telemetry })
  return telemetry
}

describe('C16 on IAM', () => {
  it('lists the grants with an expired one marked, and offers active members only to pick from', async () => {
    const access = livePort()
    open(access)
    const row = (await screen.findByText('Ada Lovelace')).closest('tr')!
    expect(within(row).getByText('Edit')).toBeInTheDocument()
    expect(within(row).getByText('Never')).toBeInTheDocument()
    expect(within(row).getByText('Grace Hopper')).toBeInTheDocument()
    expect(within(screen.getByText('Old Timer').closest('tr')!).getByText('Expired')).toBeInTheDocument()
    expect(access.list).toHaveBeenCalledWith('tnd-1001', expect.anything())
    expect(await screen.findByRole('option', { name: 'Alan Turing' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Modify Expiry' })).not.toBeInTheDocument()
  })

  it('grants without an expiry or a reason, at a wire-ready level, and reloads', async () => {
    const access = livePort()
    const telemetry = open(access)
    await screen.findByText('Ada Lovelace')
    expect(screen.getByLabelText('Expiry (optional)')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('Select a member.')).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Alan Turing' })
    fireEvent.change(screen.getByLabelText('Member'), { target: { value: 'u3' } })
    fireEvent.change(screen.getByLabelText('Level'), { target: { value: 'Approve' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(await screen.findByText('Grant added.')).toBeInTheDocument()
    expect(access.grant).toHaveBeenCalledWith('tnd-1001', { userId: 'u3', level: 'Approve' })
    await waitFor(() => expect(access.list).toHaveBeenCalledTimes(2))
    expect(telemetry.recordAction).toHaveBeenCalledWith('access_grant', 'success')
  })

  it('sends a chosen expiry and a reason, and refuses an expiry in the past', async () => {
    const access = livePort()
    open(access)
    await screen.findByRole('option', { name: 'Alan Turing' })
    fireEvent.change(screen.getByLabelText('Member'), { target: { value: 'u3' } })
    fireEvent.change(screen.getByLabelText('Expiry (optional)'), { target: { value: addCalendarDays(today, -1) } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('Choose an expiry date from today onwards.')).toBeInTheDocument()
    expect(access.grant).not.toHaveBeenCalled()
    const later = addCalendarDays(today, 30)
    fireEvent.change(screen.getByLabelText('Expiry (optional)'), { target: { value: later } })
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: ' Cover ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    await screen.findByText('Grant added.')
    expect(access.grant).toHaveBeenCalledWith('tnd-1001', { userId: 'u3', level: 'View', expiresAt: later, reason: 'Cover' })
  })

  it.each([
    [409, { errorCode: 'DUPLICATE_GRANT' }, 'That member already has access to this tender.'],
    [422, { errorCode: 'GRANTEE_NOT_ACTIVE_MEMBER' }, 'Only active members of the workspace can be granted access.'],
    [422, { errorCode: 'INVALID_EXPIRY' }, 'Choose an expiry date from today onwards.'],
    [403, {}, "You don't have permission to manage access to this tender."],
    [503, {}, 'Access could not be updated right now. Try again shortly.'],
  ])('says what a %i answer means when granting', async (status, extra, text) => {
    const access = livePort({ grant: vi.fn(async () => { throw await problem(status, extra) }) })
    const telemetry = open(access)
    await screen.findByRole('option', { name: 'Alan Turing' })
    fireEvent.change(screen.getByLabelText('Member'), { target: { value: 'u3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(telemetry.recordAction).toHaveBeenCalledWith('access_grant', 'failure')
  })

  it('revokes with the record_version it read, then drops the grant', async () => {
    const access = livePort()
    const telemetry = open(access)
    fireEvent.click(within((await screen.findByText('Ada Lovelace')).closest('tr')!).getByRole('button', { name: 'Revoke' }))
    expect(await screen.findByText('Revoked access for Ada Lovelace.')).toBeInTheDocument()
    expect(access.revoke).toHaveBeenCalledWith('tnd-1001', { userId: 'u1', recordVersion: 4 })
    await waitFor(() => expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument())
    expect(telemetry.recordAction).toHaveBeenCalledWith('access_revoke', 'success')
  })

  it('tells the user a revoke lost to a newer version and reloads the list', async () => {
    const access = livePort({ revoke: vi.fn(async () => { throw await problem(409, { errorCode: 'OPTIMISTIC_LOCK_CONFLICT' }) }) })
    open(access)
    fireEvent.click(within((await screen.findByText('Ada Lovelace')).closest('tr')!).getByRole('button', { name: 'Revoke' }))
    expect(await screen.findByText(/changed since you opened it/)).toBeInTheDocument()
    await waitFor(() => expect(access.list).toHaveBeenCalledTimes(2))
  })

  it('gates the writes on manage:tender-access, not update or delete:tender, and reads the picker only for a manager', async () => {
    const access = livePort()
    open(access, TENDER_ADMIN)
    await screen.findByText('Ada Lovelace')
    expect(screen.queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add Grant' })).not.toBeInTheDocument()
    expect(access.members).not.toHaveBeenCalled()
  })

  it('asks for a fresh login before a write', async () => {
    const access = livePort()
    vi.stubGlobal('location', { ...window.location, assign: vi.fn(), replace: vi.fn() })
    const { Wrapper } = startPlatform({ permissions: MANAGER, user: { sub: 'u-1', email: 'a@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 }, context: { mfaFreshnessSeconds: 300 } })
    renderPage(<AccessPage />, { access, wrapper: Wrapper })
    fireEvent.click(within((await screen.findByText('Ada Lovelace')).closest('tr')!).getByRole('button', { name: 'Revoke' }))
    expect(screen.getByText('This change needs a recent sign-in. Re-authenticate, then try again.')).toBeInTheDocument()
    expect(access.revoke).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('says so when the grants cannot be read, and when there are none', async () => {
    const failing = livePort({ list: vi.fn(async () => { throw new Error('down') }) })
    open(failing)
    expect(await screen.findByText('The access grants could not be loaded.')).toBeInTheDocument()
  })

  it('shows an empty list as such', async () => {
    open(livePort({ list: vi.fn(async () => []) }))
    expect(await screen.findByText('No one has been granted access.')).toBeInTheDocument()
  })

  it('keeps the fixture grants when the port is not live', async () => {
    const access = { ...livePort(), live: false }
    open(access)
    expect(await screen.findByText('John Adams')).toBeInTheDocument()
    expect(access.list).not.toHaveBeenCalled()
  })
})
