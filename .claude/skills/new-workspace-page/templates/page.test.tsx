// Template for test/unit/tender/__screen__-page.test.tsx (see ../SKILL.md): one workspace page with a
// fake repository and a recording telemetry, under the workspace layout's outlet context.
import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import __Screen__Page from '../../../src/presentation/pages/tender/__Screen__Page'
import { startPlatform, VIEWER } from '../../fixtures/platform'
import { fakeRepository, renderPage } from '../../fixtures/workspace-pages'

describe('__Screen__Page', () => {
  it('shows the rows the repository returns', async () => {
    renderPage(<__Screen__Page />)
    expect(await screen.findByRole('heading', { name: '__Title__' })).toBeInTheDocument()
  })

  it('shows the empty state when there are no rows', async () => {
    renderPage(<__Screen__Page />, { repository: fakeRepository({ /* __screen__: () => [] */ }) })
    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument()
  })

  it('records the action', async () => {
    const { telemetry } = renderPage(<__Screen__Page />)
    fireEvent.click(await screen.findByRole('button', { name: 'Action label' }))
    expect(telemetry.recordAction).toHaveBeenCalledWith('__screen___action', 'success')
  })

  it('hides writes from a viewer', async () => {
    const platform = startPlatform({ permissions: VIEWER })
    renderPage(<__Screen__Page />, { wrapper: platform.Wrapper })
    await screen.findByRole('heading', { name: '__Title__' })
    expect(screen.queryByRole('button', { name: 'Action label' })).not.toBeInTheDocument()
  })
})
