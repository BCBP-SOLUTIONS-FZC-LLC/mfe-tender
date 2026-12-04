import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accessKeys } from '../../../application/queries/keys'
import { readFailure, type ReadFailure } from '../../../application/queries/read-failure'
import type { AccessGrant } from '../../../domain/entities/tender'
import type { PersonName } from '../../../domain/entities/workflow'
import type { GrantRequest, TenderAccessPort } from '../../../domain/repositories/tender-access-port'
import { useWorkflowServices } from '../workflow/services'

export type TenderGrantsState = {
  grants: AccessGrant[] | undefined
  members: PersonName[]
  /** Set when the grants could not be read. */
  failure?: ReadFailure
  grant: (request: GrantRequest) => Promise<void>
  revoke: (grant: { userId: string; recordVersion: number }) => Promise<void>
}

/**
 * A tender's grants and the active members to pick from, over IAM's Tender ACL port. A write re-reads the grants, so
 * a revoke's next `record_version` is the one the service has. `canManage` keeps the picker's read to people who may use it.
 */
export function useTenderGrants(access: TenderAccessPort, tenderId: string, canManage: boolean): TenderGrantsState {
  const workspace = useWorkflowServices()?.workspace ?? ''
  const queryClient = useQueryClient()
  const grantsKey = accessKeys.grants(workspace, tenderId)
  const grants = useQuery({ queryKey: grantsKey, queryFn: ({ signal }) => access.list(tenderId, signal) })
  const members = useQuery({ queryKey: accessKeys.members(workspace), queryFn: ({ signal }) => access.members(signal), enabled: canManage })
  const refresh = () => queryClient.invalidateQueries({ queryKey: grantsKey })
  const grant = useMutation({ mutationFn: (request: GrantRequest) => access.grant(tenderId, request), onSettled: refresh })
  const revoke = useMutation({ mutationFn: (g: { userId: string; recordVersion: number }) => access.revoke(tenderId, g), onSettled: refresh })
  return {
    grants: grants.data,
    members: members.data ?? [],
    ...(grants.isError ? { failure: readFailure(grants.error) } : {}),
    grant: grant.mutateAsync,
    revoke: revoke.mutateAsync,
  }
}
