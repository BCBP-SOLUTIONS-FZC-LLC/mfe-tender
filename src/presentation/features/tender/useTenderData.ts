import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useParams } from 'react-router-dom'
import { getLogger } from '@bcbp-solutions-fzc-llc/frontend-sdk/logging'
import type { ApiError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { useApi } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { getTender, listIntake, listTenders } from '../../../application/use-cases/tender'
import { useTenderPatches, useTenderRepository, useTenderTelemetry } from './services'
import { APP_ID } from '../../../shared/constants/app'
import type { IntakeItem, TenderDetail, TenderListItem } from '../../../domain/entities/tender'
import type { LoadResource } from '../../../domain/events/tender-events'

type Fixture<T> = { data: T | undefined; failed: boolean; error?: ApiError; reload(): void }

/**
 * One fixture load. The lifecycle (run, abort a superseded load, reload) is the SDK's useApi.
 * An ApiError is logged and reported as `failed`; anything else is thrown to the error boundary.
 * Every finished load is reported to telemetry under `resource` (the availability and latency SLIs).
 * The ApiClient is unused until a tenders API exists.
 */
function useFixture<T>(resource: LoadResource, load: () => T, deps: unknown[]): Fixture<T> {
  const { loadStarted } = useTenderTelemetry()
  const { data, error, loading, reload } = useApi(async () => {
    const finished = loadStarted(resource)
    try {
      const value = load()
      finished('success')
      return value
    } catch (thrown) {
      finished('error')
      throw thrown
    }
  }, deps)
  const logged = useRef<unknown>(undefined)
  useEffect(() => {
    if (!error || error === logged.current) return
    logged.current = error
    getLogger({ mfe: APP_ID }).warn('tender data failed to load', { error })
  }, [error])
  return { data, failed: error !== undefined && !loading, error, reload }
}

/**
 * A fixture list the page then edits. The first load seeds the state; later edits are the page's,
 * and a second load does not wipe them. Edits are stored for the signed-in workspace, keyed by
 * `key` and the tender id when the page is under one, so a reload keeps them.
 */
export function useEditableList<T>(key: string, load: () => readonly T[]): [T[], Dispatch<SetStateAction<T[]>>] {
  const { tenderId } = useParams()
  const storageKey = tenderId ? `${tenderId}.${key}` : key
  const tenderRepository = useTenderRepository()
  const { data } = useFixture('workspace_register', load, [])
  const [rows, setRows] = useState<T[] | undefined>(() => tenderRepository.readRows<T>(storageKey))
  const [seen, setSeen] = useState<readonly T[] | undefined>(undefined)
  if (rows === undefined && data !== seen) {
    setSeen(data)
    if (data) setRows([...data])
  }
  const setSafe: Dispatch<SetStateAction<T[]>> = (next) => {
    setRows((prev) => {
      const current = prev ?? []
      const value = typeof next === 'function' ? next(current) : next
      tenderRepository.saveRows(storageKey, value)
      return value
    })
  }
  return [rows ?? [], setSafe]
}

/** An R&G read the page makes itself (R-7, P-1/P-3): the SDK's useApi, counted under `resource` like every other load. */
export function useLlmRead<T>(resource: Extract<LoadResource, 'llm_preflight' | 'llm_grants'>, load: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const { loadStarted } = useTenderTelemetry()
  return useApi(async (_api, signal) => {
    const finished = loadStarted(resource)
    try {
      const value = await load(signal)
      finished('success')
      return value
    } catch (thrown) {
      finished('error')
      throw thrown
    }
  }, deps)
}

/** A read-only fixture. Undefined until the load settles. */
export function useReadFixture<T>(load: () => T): T | undefined {
  return useFixture('workspace_register', load, []).data
}

/** The tender list. */
type LoadState = { loading: boolean; failed: boolean; error?: ApiError; reload(): void }

export function useTenderList(): LoadState & { tenders: TenderListItem[] } {
  const tenderRepository = useTenderRepository()
  const { data, failed, error, reload } = useFixture('tender_list', () => listTenders(tenderRepository), [])
  const patches = useTenderPatches()
  const tenders = (data ?? []).map((tender) => {
    const patch = patches[tender.id]
    return patch ? { ...tender, ...patch } : tender
  })
  return { tenders, loading: data === undefined && !failed, failed, error, reload }
}

/** Intake packages, same load lifecycle as the list. Callers keep their own edits after the first load. */
export function useIntakePackages(): LoadState & { packages: IntakeItem[] | undefined } {
  const tenderRepository = useTenderRepository()
  const { data, failed, error, reload } = useFixture('intake', () => listIntake(tenderRepository), [])
  return { packages: data, loading: data === undefined && !failed, failed, error, reload }
}

/** One tender for the workspace. `missing` once the load finished without a row. */
export function useTenderDetail(id: string): LoadState & { tender?: TenderDetail; missing: boolean } {
  const tenderRepository = useTenderRepository()
  const { data, failed, error, reload } = useFixture('tender_detail', () => getTender(tenderRepository, id), [id])
  const patches = useTenderPatches()
  const tender = data ? { ...data, ...patches[id] } : undefined
  return {
    tender,
    loading: data === undefined && !failed,
    missing: data === null,
    failed,
    error,
    reload,
  }
}
