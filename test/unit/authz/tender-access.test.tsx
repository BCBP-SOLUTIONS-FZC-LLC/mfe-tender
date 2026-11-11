import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../../../src/App'
import { VIEWER, startPlatform } from '../../fixtures/platform'

function renderAt(path: string) {
  render(
    <MemoryRouter basename="/t/demo" initialEntries={[path]}>
      <Routes>
        <Route path="/tenders/*" element={<App userLabel="Ada" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('tender access (read:tender / update:tender, as the shell grants)', () => {
  it('hides writes from a viewer and still shows the list', async () => {
    startPlatform({ permissions: VIEWER })
    renderAt('/t/demo/tenders')
    expect(await screen.findByText('T-482')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /\+ Upload Enquiry/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Bulk assignment' })).not.toBeInTheDocument()
  })

  it('hides intake decisions from a viewer', async () => {
    startPlatform({ permissions: VIEWER })
    renderAt('/t/demo/tenders/intake')
    expect(await screen.findByRole('heading', { name: /Tenders/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
  })

  it('hides writes for a read-only tenant', async () => {
    const { Wrapper } = startPlatform({ context: { readOnly: true } })
    render(
      <Wrapper>
        <MemoryRouter basename="/t/demo" initialEntries={['/t/demo/tenders/intake']}>
          <Routes>
            <Route path="/tenders/*" element={<App userLabel="Ada" />} />
          </Routes>
        </MemoryRouter>
      </Wrapper>,
    )
    expect(await screen.findByRole('heading', { name: /Tenders/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
  })
})

describe('bid decision step-up (SDK useStepUp)', () => {
  it('asks for MFA when the login is older than the tenant window', async () => {
    const { Wrapper } = startPlatform({
      user: { sub: 'u-1', email: 'ada@example.com', authTime: Math.floor(Date.now() / 1000) - 3600 },
      context: { mfaFreshnessSeconds: 300 },
    })
    render(
      <Wrapper>
        <MemoryRouter basename="/t/demo" initialEntries={['/t/demo/tenders/tnd-1001/risk']}>
          <Routes>
            <Route path="/tenders/*" element={<App userLabel="Ada" />} />
          </Routes>
        </MemoryRouter>
      </Wrapper>,
    )
    expect(await screen.findByText(/MFA re-authentication required/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Re-authenticate' })).toBeInTheDocument()
  })
})
