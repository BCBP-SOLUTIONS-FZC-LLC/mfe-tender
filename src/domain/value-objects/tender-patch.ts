import type { TenderDetail } from '../entities/tender'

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
    | 'bidDecision'
    | 'bidRationale'
    | 'bidDecidedBy'
    | 'bidDecidedAt'
  >
>
