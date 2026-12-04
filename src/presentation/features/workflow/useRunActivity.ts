import { useInfiniteQuery } from '@tanstack/react-query'
import type { RunEvent } from '../../../domain/entities/stage-run'
import { stageRunKeys } from '../../../application/queries/keys'
import { readFailure, type ReadFailure } from '../../../application/queries/read-failure'
import { loadActivityPage } from '../../../application/queries/run-activity'
import { useTenderTelemetry } from '../tender/services'
import { useWorkflowServices } from './services'

export type RunActivityState = {
  status: 'off' | 'loading' | 'ready' | 'failed'
  events: RunEvent[]
  failure?: ReadFailure
  /** True while the engine has a further (older) page: a short or empty page is not the end. */
  hasMore: boolean
  loadingMore: boolean
  loadMore: () => void
  reload: () => void
}

/** A run's activity, newest first, one keyset page at a time (LLD §7.12). */
export function useRunActivity(instanceId: string | undefined): RunActivityState {
  const services = useWorkflowServices()
  const { loadStarted } = useTenderTelemetry()
  const enabled = !!services && !!instanceId
  const query = useInfiniteQuery({
    queryKey: stageRunKeys.activity(services?.workspace ?? '', instanceId ?? ''),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const done = loadStarted('stage_activity')
      try {
        const page = await loadActivityPage(services!, instanceId!, pageParam, signal)
        done('success')
        return page
      } catch (error) {
        done('error')
        throw error
      }
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  })
  return {
    status: !enabled ? 'off' : query.isError && !query.data ? 'failed' : query.data ? 'ready' : 'loading',
    events: query.data?.pages.flatMap((p) => p.events) ?? [],
    ...(query.isError ? { failure: readFailure(query.error) } : {}),
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
    reload: () => void query.refetch(),
  }
}
