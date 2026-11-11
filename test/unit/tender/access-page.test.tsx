import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TENDER_ADMIN, VIEWER, startPlatform } from '../../fixtures/platform'
import { overrides, renderAt } from '../../fixtures/list-pages'
import { formatDate } from '../../../src/presentation/components/ui'
import { addCalendarDays, todayCalendarDate } from '../../../src/shared/utilities/dates'

vi.mock('../../../src/app/providers/composition', async (importOriginal) =>
  (await import('../../fixtures/repo-overrides')).withOverrides(await importOriginal()),
)

afterEach(() => {
  overrides.repo = {}
  vi.unstubAllGlobals()
})

/** tnd-1002 is open (not restricted); tnd-1001 is restricted in the fixture. */
const OPEN = '/t/demo/tenders/tnd-1002/access'
const RESTRICTED = '/t/demo/tenders/tnd-1001/access'

/** Dates relative to today, so the suite does not expire. */
const inDays = (n: number) => addCalendarDays(todayCalendarDate(), n)

function staleLogin() {
  vi.stubGlobal('location', { ...window.location, assign: vi.fn(), replace: vi.fn() })
  return startPlatform({
    user: { sub: 'u-1', email: 'ada@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 },
    context: { mfaFreshnessSeconds: 300 },
  }).Wrapper
}

async function opened() {
  await screen.findByRole('heading', { name: 'Restriction & Access' })
  await screen.findByText('John Adams')
}

function grantRow(user: string): HTMLElement {
  return screen.getByText(user).closest('tr')!
}

describe('restriction (C15)', () => {
  it('shows who restricted a restricted tender and when, with no way back', async () => {
    renderAt(RESTRICTED)
    await opened()
    expect(screen.getByText('RESTRICTED')).toBeInTheDocument()
    const applied = screen.getByText('Applied By').closest('div')!
    expect(within(applied).getByText('Tender Director')).toBeInTheDocument()
    expect(screen.getByText('Restriction cannot be reversed once confirmed.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark restricted…' })).not.toBeInTheDocument()
  })

  it('shows dashes when the restriction has no recorded time or person', async () => {
    overrides.repo = {
      getTender: (id) => {
        const real = overrides.real!.getTender(id)
        return real && { ...real, restricted: true, restrictedAt: undefined, restrictedBy: undefined }
      },
    }
    renderAt(OPEN)
    await opened()
    expect(screen.getByText('RESTRICTED')).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(2)
  })

  it('requires a reason, then restricts the tender', async () => {
    renderAt(OPEN)
    await opened()
    expect(screen.queryByText('RESTRICTED')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark restricted…' }))
    expect(screen.getByText('Restrict Tender?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByText('Restriction reason is required.')).toBeInTheDocument()
    expect(screen.getByText('Restrict Tender?')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Reason (Required)'), { target: { value: 'Board instruction' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByText('Tender marked restricted: Board instruction')).toBeInTheDocument()
    expect(screen.getByText('RESTRICTED')).toBeInTheDocument()
    expect(screen.queryByText('Restrict Tender?')).not.toBeInTheDocument()
  })

  it('cancels the confirmation without restricting', async () => {
    renderAt(OPEN)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Mark restricted…' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Restrict Tender?')).not.toBeInTheDocument()
    expect(screen.queryByText('RESTRICTED')).not.toBeInTheDocument()
  })

  it('asks for a fresh MFA login instead of restricting when the login is stale', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, replace: assign })
    const { Wrapper } = startPlatform({
      user: { sub: 'u-1', email: 'ada@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 },
      context: { mfaFreshnessSeconds: 300 },
    })
    renderAt(OPEN, Wrapper)
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Mark restricted…' }))
    fireEvent.change(screen.getByLabelText('Reason (Required)'), { target: { value: 'Board instruction' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.queryByText(/Tender marked restricted/)).not.toBeInTheDocument()
    expect(screen.getByText('Restrict Tender?')).toBeInTheDocument()
  })
})

describe('access grants (C15)', () => {
  it('changes a grant expiry, and cancels a change', async () => {
    renderAt(OPEN)
    await opened()
    fireEvent.click(within(grantRow('John Adams')).getByRole('button', { name: 'Modify Expiry' }))
    const date = screen.getByLabelText('New expiry for John Adams')
    fireEvent.change(date, { target: { value: '' } })
    expect(within(grantRow('John Adams')).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(date, { target: { value: inDays(-1) } })
    fireEvent.click(within(grantRow('John Adams')).getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Choose an expiry date from today onwards.')).toBeInTheDocument()
    fireEvent.change(date, { target: { value: inDays(120) } })
    fireEvent.click(within(grantRow('John Adams')).getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Expiry updated for John Adams.')).toBeInTheDocument()
    expect(within(grantRow('John Adams')).getByText(formatDate(inDays(120)))).toBeInTheDocument()

    fireEvent.click(within(grantRow('Mary Wilson')).getByRole('button', { name: 'Modify Expiry' }))
    expect(screen.getByLabelText('New expiry for Mary Wilson')).toHaveValue('')
    fireEvent.click(within(grantRow('Mary Wilson')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByLabelText('New expiry for Mary Wilson')).not.toBeInTheDocument()
    expect(within(grantRow('Mary Wilson')).getByText('Never')).toBeInTheDocument()
  })

  it('revokes a grant, which then has no actions', async () => {
    renderAt(OPEN)
    await opened()
    fireEvent.click(within(grantRow('Mary Wilson')).getByRole('button', { name: 'Revoke' }))
    expect(screen.getByText('Revoked access for Mary Wilson.')).toBeInTheDocument()
    const row = grantRow('Mary Wilson')
    expect(within(row).getByText('Revoked')).toBeInTheDocument()
    expect(within(row).queryByRole('button')).not.toBeInTheDocument()
  })

  it('requires a user and a reason, then adds the grant at the chosen level', async () => {
    renderAt(OPEN)
    await opened()
    expect(screen.getByLabelText('Expiry')).toHaveValue(inDays(90))
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('User and reason are required.')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('email@example.com'), { target: { value: 'new.user@example.com' } })
    fireEvent.change(screen.getByLabelText('Level'), { target: { value: 'Approve' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Covering approvals' } })
    fireEvent.change(screen.getByLabelText('Expiry'), { target: { value: inDays(-1) } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('Choose an expiry date from today onwards.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Expiry'), { target: { value: inDays(30) } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))

    expect(screen.getByText('Grant added.')).toBeInTheDocument()
    const row = grantRow('new.user@example.com')
    expect(within(row).getByText('Approve')).toBeInTheDocument()
    expect(within(row).getByText(formatDate(inDays(30)))).toBeInTheDocument()
    expect(within(row).getByText('Active')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('email@example.com')).toHaveValue('')
  })

  it('asks for a fresh MFA login before granting, revoking or extending access', async () => {
    renderAt(OPEN, staleLogin())
    await opened()
    fireEvent.change(screen.getByPlaceholderText('email@example.com'), { target: { value: 'new.user@example.com' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Covering approvals' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Grant' }))
    expect(screen.getByText('This change needs a recent sign-in. Re-authenticate, then try again.')).toBeInTheDocument()
    expect(screen.queryByText('new.user@example.com')).not.toBeInTheDocument()

    fireEvent.click(within(grantRow('Mary Wilson')).getByRole('button', { name: 'Revoke' }))
    expect(within(grantRow('Mary Wilson')).queryByText('Revoked')).not.toBeInTheDocument()

    fireEvent.click(within(grantRow('John Adams')).getByRole('button', { name: 'Modify Expiry' }))
    fireEvent.change(screen.getByLabelText('New expiry for John Adams'), { target: { value: inDays(10) } })
    fireEvent.click(within(grantRow('John Adams')).getByRole('button', { name: 'Save' }))
    expect(screen.queryByText('Expiry updated for John Adams.')).not.toBeInTheDocument()
  })
})

describe('access permissions', () => {
  it('shows a viewer the grants and no writes', async () => {
    const { Wrapper } = startPlatform({ permissions: VIEWER })
    renderAt(OPEN, Wrapper)
    await opened()
    expect(screen.queryByRole('button', { name: 'Mark restricted…' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Modify Expiry' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add Grant' })).not.toBeInTheDocument()
  })

  it('lets an editor without delete change expiry but not revoke', async () => {
    const { Wrapper } = startPlatform({ permissions: TENDER_ADMIN.filter((p) => p !== 'delete:tender') })
    renderAt(OPEN, Wrapper)
    await opened()
    expect(screen.getAllByRole('button', { name: 'Modify Expiry' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument()
  })
})
