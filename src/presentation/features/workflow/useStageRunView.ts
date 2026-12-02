import { useMemo } from 'react'
import type { StageRun } from '../../../domain/entities/stage-run'
import type { StageWorkflow } from '../../../domain/entities/tender'
import type { ReadFailure } from '../../../application/queries/read-failure'
import { runForStage } from '../../../application/queries/stage-runs'
import { listStages } from '../../../application/queries/tender-queries'
import { useTenderRepository } from '../tender/services'
import { useStageRuns } from './useStageRuns'

export type StageRunView =
  | { status: 'loading' }
  | { status: 'failed'; failure: ReadFailure }
  | { status: 'not-found' }
  | {
      status: 'ready'
      stage: StageWorkflow
      /** The live run, else the newest finished one. */
      run?: StageRun
      earlier: StageRun[]
    }

/**
 * One Stage and its runs for the C7 detail and C7a pages. With the Execution API on the runs are the joined ones;
 * otherwise the Stage's own (fixture) runs. The Stage list itself is still the repository's (LLD §15 item 15).
 */
export function useStageRunView(tenderId: string, stageKey: string): StageRunView {
  const repository = useTenderRepository()
  const runs = useStageRuns(tenderId)
  const stage = useMemo(() => listStages(repository).find((s) => s.id === stageKey), [repository, stageKey])
  if (runs.status === 'loading') return { status: 'loading' }
  if (runs.status === 'failed') return { status: 'failed', failure: runs.failure }
  if (!stage) return { status: 'not-found' }
  const { live, earlier } = runForStage(runs.status === 'ready' ? runs.runs : stage.runs, stageKey)
  return { status: 'ready', stage, run: live ?? earlier[0], earlier: live ? earlier : earlier.slice(1) }
}
