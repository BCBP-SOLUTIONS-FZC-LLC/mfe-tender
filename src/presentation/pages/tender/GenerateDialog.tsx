import { useRef, useState } from 'react'
import { useCurrentUser, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { navigate } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { Badge, MessageBanner, Panel, PrimaryButton, SecondaryButton } from '../../components/ui'
import { GapReportList } from '../../components/llm'
import { planGeneration } from '../../../application/use-cases/tender'
import type { GenerationHandle } from '../../../domain/entities/llm'
import type { DeliverableItem } from '../../../domain/entities/tender'
import { newIdempotencyKey } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { llmFailure } from '../../features/tender/llm-errors'
import { useLlm, useTenderTelemetry } from '../../features/tender/services'
import { useLlmRead } from '../../features/tender/useTenderData'
import { useWorkflowServices } from '../../features/workflow/services'

/**
 * "Generate whole Deliverable" (LLM spec §5.5 steps 1 to 3): the pre-flight (R-7) lists each section's missing inputs,
 * the person may still start (a section with missing inputs becomes a gap, it does not stop the run), and Start (W-1)
 * is sent with one Idempotency-Key per intent. Then the run is Drafting's: C11.
 * ⚠ Boundary guess (LLD §15 item 29): the spec's diagram draws mfe-drafting here; confirm before relying on it.
 */
export default function GenerateDialog({
  deliverable,
  tenderId,
  onClose,
  onStarted,
}: {
  deliverable: DeliverableItem
  tenderId: string
  onClose: () => void
  onStarted: (handle: GenerationHandle) => void
}) {
  const t = useT(APP_ID)
  const llm = useLlm()
  const { recordAction } = useTenderTelemetry()
  const user = useCurrentUser()
  const basePath = useWorkflowServices()?.basePath ?? ''
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  // One key per Start click; a retry after a failure reuses it, so a lost answer cannot start two runs.
  const key = useRef<string | null>(null)

  const sectionTypes = [...new Set(deliverable.sections.map((s) => s.type))]
  const check = useLlmRead('llm_preflight', (signal) => llm.requiredInputCheck({ tenderId, capability: deliverable.capability, sectionTypes }, signal), [tenderId, deliverable.id])

  const titleOf = (type: string) => deliverable.sections.filter((s) => s.type === type).map((s) => s.title).join(', ')
  const blocking = Object.values(check.data?.perSection ?? {}).some((r) => r.blocking)

  async function start() {
    if (starting) return
    key.current ??= newIdempotencyKey()
    const planned = planGeneration({ deliverable, tenderId, me: user?.sub ?? '', reviewers: [], idempotencyKey: key.current, now: Date.now() })
    if (!planned.ok) {
      recordAction('generation_start', 'failure')
      setError(planned.failure === 'run-live' ? t('deliverables.runLive') : planned.failure === 'no-recipient' ? t('deliverables.noRecipient') : t('deliverables.notGeneratable'))
      return
    }
    setStarting(true)
    setError(null)
    try {
      const handle = await llm.startGeneration(planned.request)
      key.current = null
      recordAction('generation_start', 'success')
      onStarted(handle)
      navigate('drafting', `${basePath}/drafting/tenders/${tenderId}/generations/${handle.generationId}`)
    } catch (thrown) {
      recordAction('generation_start', 'failure')
      setError(llmFailure(thrown, t).text)
    } finally {
      setStarting(false)
    }
  }

  return (
    <Panel title={t('deliverables.generateTitle', { name: deliverable.name })}>
      {check.loading ? <p className="m-0 text-sm text-aura-muted">{t('deliverables.preflightRunning')}</p> : null}
      {check.error ? <MessageBanner tone="warning">{llmFailure(check.error, t).text}</MessageBanner> : null}
      {check.data ? (
        <div className="space-y-3">
          <p className="m-0 text-sm font-medium">{t('deliverables.preflight')}</p>
          {Object.entries(check.data.perSection).map(([type, report]) => (
            <div key={type} className="rounded-lg border border-aura-border p-2">
              <p className="m-0 mb-1 flex items-center gap-2 text-sm font-semibold">
                {titleOf(type) || type}
                {report.blocking ? <Badge tone="red">{t('llm.gapBlocking')}</Badge> : <Badge tone="green">{t('deliverables.inputsReady')}</Badge>}
              </p>
              {report.blocking || report.missingRoles.length || report.unresolvedEntities.length || report.emptyCollections.length ? <GapReportList report={report} /> : null}
            </div>
          ))}
          {blocking ? <p className="m-0 text-sm text-aura-muted">{t('deliverables.gapsWillBeMarked')}</p> : null}
        </div>
      ) : null}
      {error ? (
        <div className="mt-3">
          <MessageBanner tone="warning">{error}</MessageBanner>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <PrimaryButton disabled={starting || check.loading} onClick={() => void start()}>
          {blocking ? t('deliverables.startAnyway') : t('deliverables.start')}
        </PrimaryButton>
        <SecondaryButton onClick={onClose}>{t('deliverables.cancel')}</SecondaryButton>
      </div>
    </Panel>
  )
}
