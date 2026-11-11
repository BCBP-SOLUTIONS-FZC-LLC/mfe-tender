import type { ReactNode } from 'react'
import { Can, useReadOnly } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'

/**
 * Tender write gates, as the shell's role map grants them (web-shell src/domain/rules/permissions.ts:
 * update:tender, delete:tender). A read-only tenant (the SDK's useReadOnly) gets no writes. UI hints
 * only: the service authorises every call.
 */
function WritableCan({ action, children }: { action: 'update' | 'delete'; children: ReactNode }) {
  const readOnly = useReadOnly()
  if (readOnly) return null
  return (
    <Can action={action} resource="tender">
      {children}
    </Can>
  )
}

/** Renders `children` only when the user may change a tender. */
export function UpdateOnly({ children }: { children: ReactNode }) {
  return <WritableCan action="update">{children}</WritableCan>
}

/** Renders `children` only when the user may delete a tender. */
export function DeleteOnly({ children }: { children: ReactNode }) {
  return <WritableCan action="delete">{children}</WritableCan>
}
