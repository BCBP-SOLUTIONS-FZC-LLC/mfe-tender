import { useQuery } from '@tanstack/react-query'
import { stageRunKeys } from '../../../application/queries/keys'
import { useWorkflowServices } from './services'

/** The BPMN XML of a run's pinned version, or undefined while it loads or when it cannot be read. A published version never changes. */
export function useVersionBpmn(workflowId: string | undefined, versionId: string | undefined): { xml?: string; failed: boolean } {
  const services = useWorkflowServices()
  const enabled = !!services && !!workflowId && !!versionId
  const query = useQuery({
    queryKey: stageRunKeys.bpmn(services?.workspace ?? '', workflowId ?? '', versionId ?? ''),
    queryFn: ({ signal }) => services!.catalog.getVersionBpmn(workflowId!, versionId!, signal),
    enabled,
    staleTime: Infinity,
  })
  return { xml: query.data, failed: query.isError }
}
