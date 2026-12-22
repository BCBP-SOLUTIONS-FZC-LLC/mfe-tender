import type { ReactNode } from 'react'
import { Can, useFeatureFlag, useHasPermission, useReadOnly } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useLlm } from './services'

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

/**
 * Whether the user may start an AI action on a tender: `use:ai-drafting` (every role in the shell's map, LLM spec §4.3) and
 * `update:tender`, as the controls it replaces sat inside `UpdateOnly`; and whether the workspace is read-only. A read-only workspace shows the control disabled with its reason, not hidden. R&G authorises
 * every call by grant level; this is a hint.
 */
export function useAiDrafting(): { allowed: boolean; readOnly: boolean } {
  const enabled = useAiEnabled()
  const mayUseAi = useHasPermission('use', 'ai-drafting')
  const mayUpdate = useHasPermission('update', 'tender')
  const allowed = enabled && mayUseAi && mayUpdate
  const readOnly = useReadOnly()
  return { allowed, readOnly }
}

/**
 * The AI controls are real only against R&G. While the port is the fixture they are shown only when the workspace
 * has the `tenders.ai-preview` flag on (the SDK's feature flags), so a fixture never passes for an AI answer.
 */
export function useAiEnabled(): boolean {
  const live = useLlm().live
  const preview = useFeatureFlag('tenders.ai-preview', false)
  return live || preview
}

/** Renders `children` only for `read:collection-grants` (`tender_admin` and above): C16's AI access diagnosis. A read, so read-only does not hide it. */
export function ReadGrantDiagnosisOnly({ children }: { children: ReactNode }) {
  const enabled = useAiEnabled()
  return enabled ? (
    <Can action="read" resource="collection-grants">
      {children}
    </Can>
  ) : null
}
