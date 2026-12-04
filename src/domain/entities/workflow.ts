// What the Definition Service and IAM tell us that the Stages screens use (LLD §6.5). Read models only.

/** A workflow template's root record (Definition `WorkflowSummary`) plus whether its active version is still valid. */
export type WorkflowSummary = {
  id: string
  key: string
  name: string
  description: string
  activeVersionId?: string
  activeVersionNumber?: number
  hasDraft: boolean
  /** False once a membership revocation invalidated a default assignee: shown as "Needs attention", not pickable. */
  isValid: boolean
}

export type DepartmentLevel = 'preparator' | 'reviewer' | 'approver'

/** One person in a department at a level (IAM P-9). */
export type DepartmentMember = { userId: string; level: DepartmentLevel }

/** The tenant's own label for a department level (IAM P-12). Show the label, send the code. */
export type LevelLabel = { code: string; displayName: string }

/** A user as `POST /users:batch` answers it. */
export type PersonName = { userId: string; displayName: string }
export type PersonBatch = { users: PersonName[]; missing: string[] }
