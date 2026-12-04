import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { StageRun } from '../../../domain/entities/stage-run'
import { stageRunKeys } from '../../../application/queries/keys'
import { readFailure, type ReadFailure } from '../../../application/queries/read-failure'
import { eventConcerns } from '../../../application/queries/stage-runs'
import { loadStageRuns } from '../../../application/queries/stage-run-join'
import { useTenderTelemetry } from '../tender/services'
import { useWorkflowServices } from './services'

export type StageRunsState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'ready'; runs: StageRun[] }
  | { status: 'failed'; failure: ReadFailure }

/**
 * A tender's workflow runs, joined for display (LLD §6.5). `off` when no provider is mounted or the runs are still
 * fixtures: the page keeps the runs the repository gave it.
 */
export function useStageRuns(tenderId: string): StageRunsState {
  const services = useWorkflowServices()
  const { loadStarted } = useTenderTelemetry()
  const enabled = services?.joinRuns === true
  const query = useQuery({
    queryKey: stageRunKeys.tender(services?.workspace ?? '', tenderId),
    queryFn: async ({ signal }) => {
      const done = loadStarted('stage_runs')
      try {
        const runs = await loadStageRuns(services!, tenderId, signal)
        done('success')
        return runs
      } catch (error) {
        done('error')
        throw error
      }
    },
    enabled,
  })

  // Freshness (LLD §7.14): a poll tick, or a live event about this tender, re-reads the runs and any open activity.
  const queryClient = useQueryClient()
  const events = services?.events
  const workspace = services?.workspace
  const runIds = (query.data ?? []).map((r) => r.id).join(',')
  useEffect(() => {
    if (!events) return
    const instanceIds = runIds ? runIds.split(',') : []
    return events.subscribe((event) => {
      if (!eventConcerns(event, { subjectId: tenderId, instanceIds })) return
      void queryClient.invalidateQueries({ predicate: (q) => stageRunKeys.isRefreshable(workspace, q.queryKey) })
    })
  }, [events, workspace, tenderId, runIds, queryClient])

  if (!enabled) return { status: 'off' }
  if (query.isError) return { status: 'failed', failure: readFailure(query.error) }
  if (query.data) return { status: 'ready', runs: query.data }
  return { status: 'loading' }
}
