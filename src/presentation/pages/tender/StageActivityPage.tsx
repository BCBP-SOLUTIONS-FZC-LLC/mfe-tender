import { Link, useOutletContext, useParams } from 'react-router-dom'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { EmptyState, MessageBanner, PageHeader, Panel, PrimaryButton, SecondaryButton, formatWhen } from '../../components/ui'
import { activityKind } from '../../../application/use-cases/tender'
import type { RunEvent, StageRun } from '../../../domain/entities/stage-run'
import type { TenderDetail } from '../../../domain/entities/tender'
import { APP_ID } from '../../../shared/constants/app'
import { useRunActivity } from '../../features/workflow/useRunActivity'
import { useStageRunView } from '../../features/workflow/useStageRunView'

/** A run's activity (C7a): the engine's event log, newest first, a page at a time. */
export default function StageActivityPage() {
  useRouteTemplate('/t/:slug/tenders/:tenderId/stages/:stageKey/activity')
  const t = useT(APP_ID)
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const { stageKey = '' } = useParams()
  const view = useStageRunView(tender.id, stageKey)
  const run = view.status === 'ready' ? view.run : undefined
  const activity = useRunActivity(run?.id)
  const back = (
    <Link className="text-sm text-[color:var(--aura-primary-ink)] underline" to={`/tenders/${tender.id}/stages/${encodeURIComponent(stageKey)}`}>
      {t('runActivity.back')}
    </Link>
  )

  // One literal t() per event kind; a type the log names but this remote does not know reads "Other activity".
  function eventLabel(eventType: string): string {
    switch (activityKind(eventType)) {
      case 'instance-started':
        return t('runActivity.instanceStarted')
      case 'instance-paused':
        return t('runActivity.instancePaused')
      case 'instance-resumed':
        return t('runActivity.instanceResumed')
      case 'instance-completed':
        return t('runActivity.instanceCompleted')
      case 'instance-terminated':
        return t('runActivity.instanceTerminated')
      case 'instance-cancelled':
        return t('runActivity.instanceCancelled')
      case 'instance-failed':
        return t('runActivity.instanceFailed')
      case 'instance-degraded':
        return t('runActivity.instanceDegraded')
      case 'instance-force-routed':
        return t('runActivity.instanceForceRouted')
      case 'task-created':
        return t('runActivity.taskCreated')
      case 'task-assigned':
        return t('runActivity.taskAssigned')
      case 'task-claimed':
        return t('runActivity.taskClaimed')
      case 'task-started':
        return t('runActivity.taskStarted')
      case 'task-completed':
        return t('runActivity.taskCompleted')
      case 'task-deferred':
        return t('runActivity.taskDeferred')
      case 'task-reassigned':
        return t('runActivity.taskReassigned')
      case 'task-superseded':
        return t('runActivity.taskSuperseded')
      case 'task-failed':
        return t('runActivity.taskFailed')
      case 'task-sla-warning':
        return t('runActivity.taskSlaWarning')
      case 'task-sla-breached':
        return t('runActivity.taskSlaBreached')
      default:
        return t('runActivity.other')
    }
  }

  const failureMessage = (failure: 'forbidden' | 'not-found' | 'unavailable' | undefined) =>
    failure === 'forbidden' ? t('runActivity.forbidden') : failure === 'not-found' ? t('runActivity.notFound') : t('runActivity.unavailable')

  const stepName = (r: StageRun | undefined, e: RunEvent) => (e.nodeKey ? (r?.versionNodes?.find((n) => n.nodeKey === e.nodeKey)?.name ?? r?.versionNodes?.find((n) => n.nodeKey === e.nodeKey)?.nodeId) : undefined)

  let body
  if (view.status === 'loading') body = <MessageBanner tone="info">{t('runActivity.loading')}</MessageBanner>
  else if (view.status === 'failed') body = <MessageBanner tone="warning">{failureMessage(view.failure)}</MessageBanner>
  else if (view.status === 'not-found') body = <EmptyState message={t('runActivity.notFound')} />
  else if (!run) body = <EmptyState message={t('runActivity.noRun')} />
  else if (activity.status === 'failed') {
    body = (
      <MessageBanner tone="warning">
        {failureMessage(activity.failure)}{' '}
        {activity.failure === 'forbidden' ? null : <SecondaryButton onClick={activity.reload}>{t('runActivity.retry')}</SecondaryButton>}
      </MessageBanner>
    )
  } else if (activity.status === 'loading' || activity.status === 'off') body = <MessageBanner tone="info">{t('runActivity.loading')}</MessageBanner>
  else if (activity.events.length === 0 && !activity.hasMore) body = <EmptyState message={t('runActivity.empty')} />
  else {
    body = (
      <Panel title={t('runActivity.title')}>
        <ol className="m-0 list-none space-y-3 p-0" aria-label={t('runActivity.listLabel')}>
          {activity.events.map((e) => {
            const step = stepName(run, e)
            const reason = typeof e.payload.reason === 'string' && e.payload.reason.trim() ? e.payload.reason.trim() : undefined
            return (
              <li key={e.id} className="border-b border-aura-border/70 pb-3 last:border-0">
                <p className="m-0 text-sm font-medium">{eventLabel(e.eventType)}</p>
                <p className="m-0 text-xs text-aura-muted">
                  {formatWhen(e.occurredAt)} · {e.actor ? (e.actor.name ?? t('runActivity.unknownUser')) : t('runActivity.system')}
                </p>
                {step ? <p className="m-0 text-xs text-aura-muted">{t('runActivity.step', { step })}</p> : null}
                {reason ? <p className="m-0 text-xs text-aura-muted">{t('runActivity.reason', { reason })}</p> : null}
              </li>
            )
          })}
        </ol>
        {activity.hasMore ? (
          <div className="mt-3">
            <PrimaryButton onClick={activity.loadMore} disabled={activity.loadingMore}>
              {activity.loadingMore ? t('runActivity.loadingMore') : t('runActivity.loadMore')}
            </PrimaryButton>
          </div>
        ) : null}
      </Panel>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader title={view.status === 'ready' ? view.stage.stageName : t('runActivity.title')} section={t('runActivity.title')} subtitle={t('runActivity.subtitle')} actions={back} />
      {body}
    </div>
  )
}
