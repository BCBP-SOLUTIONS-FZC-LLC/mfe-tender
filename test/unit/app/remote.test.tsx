import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App, { workspaceBasename } from '../../../src/App'

describe('workspaceBasename (as web-shell computes its basename)', () => {
  it.each([
    ['/tenders', ''],
    ['/tenders/intake', ''],
    ['/t/acme/tenders', '/t/acme'],
    ['/t/acme/tenders/tnd-1001', '/t/acme'],
    ['/', ''],
  ])('%s → %j', (path, basename) => {
    expect(workspaceBasename(path)).toBe(basename)
  })

  it('is empty without runtime config (standalone)', async () => {
    vi.resetModules()
    vi.doMock('@bcbp-solutions-fzc-llc/frontend-sdk/config', () => ({ tryGetConfig: () => undefined }))
    const standalone = await import('../../../src/App')
    expect(standalone.workspaceBasename('/t/acme/tenders')).toBe('')
    vi.doUnmock('@bcbp-solutions-fzc-llc/frontend-sdk/config')
  })
})

describe('App inside the shell', () => {
  it('routes under the workspace prefix with its own router', async () => {
    window.history.replaceState({}, '', '/t/acme/tenders/intake')
    render(<App userLabel="Ada" />)
    expect(await screen.findByRole('heading', { name: /Intake inbox/ })).toBeInTheDocument()
    // The section switch moved to the shell's sidebar.
    expect(screen.queryByRole('link', { name: 'All tenders' })).not.toBeInTheDocument()
  })
})
