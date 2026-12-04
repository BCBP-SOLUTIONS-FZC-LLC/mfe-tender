import { useQuery } from '@tanstack/react-query'
import type { DepartmentMember, LevelLabel, PersonName, WorkflowSummary } from '../../../domain/entities/workflow'
import type { VersionNodes } from '../../../domain/repositories/workflow-ports'
import { stageRunKeys } from '../../../application/queries/keys'
import { useWorkflowServices } from './services'

type Read<T> = { data?: T; loading: boolean; failed: boolean }

const read = <T,>(q: { data: T | undefined; isError: boolean; isPending: boolean; fetchStatus: string }): Read<T> => ({
  data: q.data,
  failed: q.isError,
  loading: q.isPending && q.fetchStatus !== 'idle',
})

/** The active workflows a Stage can start (Definition, all pages; invalid ones are marked). */
export function useActiveWorkflows(): Read<WorkflowSummary[]> {
  const services = useWorkflowServices()
  return read(
    useQuery({
      queryKey: stageRunKeys.workflows(services?.workspace ?? ''),
      queryFn: ({ signal }) => services!.catalog.listActiveWorkflows(signal),
      enabled: !!services,
    }),
  )
}

/** A version's steps and outside waits, for the start preview. A published version never changes. */
export function useVersionPlan(workflowId: string | undefined, versionId: string | undefined): Read<VersionNodes> {
  const services = useWorkflowServices()
  return read(
    useQuery({
      queryKey: stageRunKeys.plan(services?.workspace ?? '', workflowId ?? '', versionId ?? ''),
      queryFn: ({ signal }) => services!.catalog.getVersionNodes(workflowId!, versionId!, signal),
      enabled: !!services && !!workflowId && !!versionId,
      staleTime: Infinity,
    }),
  )
}

/** The members of a department with their level (IAM P-9), read when a step's Change picker opens. */
export function useDepartmentMembers(departmentId: string | undefined, enabled = true): Read<DepartmentMember[]> {
  const services = useWorkflowServices()
  return read(
    useQuery({
      queryKey: stageRunKeys.members(services?.workspace ?? '', departmentId ?? ''),
      queryFn: ({ signal }) => services!.people.departmentMembers(departmentId!, signal),
      enabled: !!services && !!departmentId && enabled,
    }),
  )
}

/** The tenant's own labels for the department levels (IAM P-12): show the label, send the code. */
export function useLevelLabels(): Read<LevelLabel[]> {
  const services = useWorkflowServices()
  return read(
    useQuery({
      queryKey: stageRunKeys.levelLabels(services?.workspace ?? ''),
      queryFn: ({ signal }) => services!.people.levelLabels(signal),
      enabled: !!services,
      staleTime: 5 * 60_000,
    }),
  )
}

/** Names for user ids (IAM `users:batch`, at most 200 per read); an id it cannot name is absent from the result. */
export function usePersonNames(ids: readonly string[]): Read<PersonName[]> {
  const services = useWorkflowServices()
  const unique = [...new Set(ids)].slice(0, 200)
  return read(
    useQuery({
      queryKey: stageRunKeys.names(services?.workspace ?? '', unique),
      queryFn: async ({ signal }) => (await services!.people.users(unique, signal)).users,
      enabled: !!services && unique.length > 0,
    }),
  )
}
