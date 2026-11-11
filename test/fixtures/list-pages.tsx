// Shared by the list, intake, access and activity page tests. Not a test file (vitest only collects *.test.ts[x]).
import { render } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import App from '../../src/App'

export { overrides } from './repo-overrides'

/** Renders the remote embedded under the shell's workspace route, as the e2e tests do. */
export function renderAt(path: string, Wrapper?: ComponentType<{ children: ReactNode }>) {
  const tree = (
    <MemoryRouter basename="/t/demo" initialEntries={[path]}>
      <Routes>
        <Route path="/tenders/*" element={<App userLabel="Ada" />} />
      </Routes>
    </MemoryRouter>
  )
  return render(Wrapper ? <Wrapper>{tree}</Wrapper> : tree)
}
