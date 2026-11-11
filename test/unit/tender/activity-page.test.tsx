import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { overrides, renderAt } from '../../fixtures/list-pages'

vi.mock('../../../src/app/providers/composition', async (importOriginal) =>
  (await import('../../fixtures/repo-overrides')).withOverrides(await importOriginal()),
)

afterEach(() => {
  overrides.repo = {}
})

const FEED = '/t/demo/tenders/tnd-1001/activity'

/** The feed's entries: list items stamped with a time. */
function entries(): HTMLElement[] {
  return screen.queryAllByRole('listitem').filter((li) => li.querySelector('time'))
}

async function loaded() {
  await screen.findByText('Generated KTI extraction')
}

describe('activity feed (C17)', () => {
  it('shows every entry under All', async () => {
    renderAt(FEED)
    await loaded()
    expect(entries()).toHaveLength(5)
  })

  it.each([
    ['Human', 3],
    ['Automation', 2],
    ['Uploads', 1],
    ['Decisions', 1],
    ['Approvals', 1],
    ['AI Generation', 1],
  ])('filters by %s', async (filter, count) => {
    renderAt(FEED)
    await loaded()
    fireEvent.click(screen.getByRole('button', { name: filter }))
    expect(entries()).toHaveLength(count)
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(entries()).toHaveLength(5)
  })
})

describe('activity feed with no entries', () => {
  it('says there is no activity', async () => {
    overrides.repo = { activity: () => [] }
    renderAt(FEED)
    expect(await screen.findByText('No activity')).toBeInTheDocument()
    expect(screen.getByText('No activity for this filter.')).toBeInTheDocument()
  })
})
