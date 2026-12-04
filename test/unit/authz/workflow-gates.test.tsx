// The Workflow and access gates (useTenderAccess.tsx): each renders its children only for its own permission,
// and never in a read-only tenant. UI hints only; the services authorise every call.
import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import {
  DeleteOnly,
  ManageAccessOnly,
  ManageRunsOnly,
  StartWorkflowOnly,
  UpdateOnly,
} from '../../../src/presentation/features/tender/useTenderAccess'
import { startPlatform } from '../../fixtures/platform'

const GATES: ReadonlyArray<{ name: string; permission: `${string}:${string}`; Gate: (p: { children: ReactNode }) => ReactNode }> = [
  { name: 'UpdateOnly', permission: 'update:tender', Gate: UpdateOnly },
  { name: 'DeleteOnly', permission: 'delete:tender', Gate: DeleteOnly },
  { name: 'StartWorkflowOnly', permission: 'start:workflows', Gate: StartWorkflowOnly },
  { name: 'ManageRunsOnly', permission: 'manage:workflow-runs', Gate: ManageRunsOnly },
  { name: 'ManageAccessOnly', permission: 'manage:tender-access', Gate: ManageAccessOnly },
]

function show(Gate: (p: { children: ReactNode }) => ReactNode, o: Parameters<typeof startPlatform>[0]) {
  const { Wrapper } = startPlatform(o)
  render(
    <Wrapper>
      <Gate>
        <button type="button">guarded</button>
      </Gate>
    </Wrapper>,
  )
}

describe.each(GATES)('$name', ({ permission, Gate }) => {
  it('shows its children to someone holding its permission', async () => {
    show(Gate, { permissions: [permission] })
    expect(await screen.findByRole('button', { name: 'guarded' })).toBeInTheDocument()
  })

  it('hides them from someone who holds only read:tender', () => {
    show(Gate, { permissions: ['read:tender'] })
    expect(screen.queryByRole('button', { name: 'guarded' })).not.toBeInTheDocument()
  })

  it('hides them in a read-only tenant, whatever the permission', () => {
    show(Gate, { permissions: [permission], context: { readOnly: true } })
    expect(screen.queryByRole('button', { name: 'guarded' })).not.toBeInTheDocument()
  })
})

describe('the gates do not stand in for each other', () => {
  const others = (keep: string) => GATES.filter((g) => g.name !== keep)

  it.each(GATES)('$permission opens only $name', ({ name, permission }) => {
    for (const other of others(name)) {
      show(other.Gate, { permissions: [permission] })
      expect(screen.queryByRole('button', { name: 'guarded' }), `${other.name} with ${permission}`).not.toBeInTheDocument()
      cleanup()
    }
  })
})
