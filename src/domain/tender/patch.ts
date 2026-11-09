import type { TenderDetail } from './model'

/** Fields a signed-in user can change before a tenders API exists. */
export type TenderPatch = Partial<
  Pick<
    TenderDetail,
    | 'lifecycleState'
    | 'stageName'
    | 'stageState'
    | 'restricted'
    | 'assignedTo'
    | 'statusLabel'
    | 'ownerDepartment'
    | 'restrictedAt'
    | 'restrictedBy'
    | 'workflowName'
  >
>
