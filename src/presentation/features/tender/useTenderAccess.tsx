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

/**
 * Renders `children` only when the user may manage a restricted tender's access grants (`manage:tender-access`,
 * IAM's Tender ACL routes). A read-only tenant gets none. The grants on fixtures still use update/delete:tender.
 */
export function ManageAccessOnly({ children }: { children: ReactNode }) {
  const readOnly = useReadOnly()
  if (readOnly) return null
  return (
    <Can action="manage" resource="tender-access">
      {children}
    </Can>
  )
}

function PermissionOnly({ action, resource, children }: { action: string; resource: string; children: ReactNode }) {
  const readOnly = useReadOnly()
  if (readOnly) return null
  return (
    <Can action={action} resource={resource}>
      {children}
    </Can>
  )
}

/** Renders `children` only when the user may start a Stage's workflow (`start:workflows`: `tender_admin` and above). */
export function StartWorkflowOnly({ children }: { children: ReactNode }) {
  return <PermissionOnly action="start" resource="workflows">{children}</PermissionOnly>
}

/** Renders `children` only when the user may intervene in a run (`manage:workflow-runs`: `tenant_admin` and `tenant_owner`). */
export function ManageRunsOnly({ children }: { children: ReactNode }) {
  return <PermissionOnly action="manage" resource="workflow-runs">{children}</PermissionOnly>
}
