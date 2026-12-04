import { Link, useOutletContext, useParams } from 'react-router-dom'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Badge, EmptyState, MessageBanner, PageHeader, Panel, ProgressBar, formatWhen } from '../../components/ui'
import { instanceStatusLabel, stageProgress } from '../../../application/use-cases/tender'
import type { StageRun } from '../../../domain/entities/stage-run'
import type { TenderDetail } from '../../../domain/entities/tender'
import { APP_ID } from '../../../shared/constants/app'
import { useStageRunView } from '../../features/workflow/useStageRunView'
import RunGraphPanel from './RunGraphPanel'

/** One Stage's workflow run (C7): its status, workflow, progress and graph, with the way into its activity (C7a). */
export default function StageRunPage() {
  useRouteTemplate('/t/:slug/tenders/:tenderId/stages/:stageKey')
  const t = useT(APP_ID)
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const { stageKey = '' } = useParams()
  const view = useStageRunView(tender.id, stageKey)
  const back = (
    <Link className="text-sm text-[color:var(--aura-primary-ink)] underline" to={`/tenders/${tender.id}/stages`}>
      {t('stageRun.backToStages')}
    </Link>
  )

  // One literal t() per engine status; an unknown one is shown as sent.
  function statusLabel(run: StageRun): string {
    switch (instanceStatusLabel(run.status)) {
      case 'running':
        return t('stages.statusRunning')
      case 'paused':
        return t('stages.statusPaused')
      case 'completed':
        return t('stages.statusCompleted')
      case 'terminated':
        return t('stages.statusTerminated')
      case 'failed':
        return t('stages.statusFailed')
      case 'degraded':
        return t('stages.statusDegraded')
      default:
        return run.status
    }
  }

  if (view.status !== 'ready') {
    return (
      <div className="space-y-4">
        <PageHeader title={t('stageRun.title')} subtitle={t('stageRun.subtitle')} actions={back} />
        {view.status === 'loading' ? <MessageBanner tone="info">{t('stageRun.loading')}</MessageBanner> : null}
        {view.status === 'not-found' ? <EmptyState message={t('stageRun.notFound')} /> : null}
        {view.status === 'failed' ? (
          <MessageBanner tone="warning">{view.failure === 'forbidden' ? t('stageRun.forbidden') : t('stageRun.unavailable')}</MessageBanner>
        ) : null}
      </div>
    )
  }

  const { stage, run, earlier } = view
  const progress = run ? stageProgress(run) : null
  return (
    <div className="space-y-4">
      <PageHeader title={stage.stageName} section={t('stageRun.title')} subtitle={t('stageRun.subtitle')} actions={back} />
      {!run ? (
        <EmptyState message={t('stageRun.noRun')} />
      ) : (
        <>
          <Panel title={t('stageRun.title')}>
            <dl className="m-0 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-aura-muted">{t('stageRun.status')}</dt>
                <dd className="m-0">
                  <Badge tone={run.status === 'COMPLETED' ? 'green' : run.status === 'RUNNING' ? 'blue' : 'amber'}>{statusLabel(run)}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-aura-muted">{t('stageRun.workflow')}</dt>
                <dd className="m-0">
                  {run.workflowName ? t('stages.workflowVersion', { workflow: run.workflowName, version: run.versionNumber ?? '?' }) : t('stages.detailsUnavailable')}
                </dd>
              </div>
              <div>
                <dt className="text-aura-muted">{t('stageRun.progress')}</dt>
                <dd className="m-0 max-w-[12rem]">
                  {progress === null ? (
                    t('stages.detailsUnavailable')
                  ) : (
                    <>
                      <ProgressBar value={progress} />
                      <span className="text-xs text-aura-muted">{progress}%</span>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-aura-muted">{t('stageRun.started')}</dt>
                <dd className="m-0">{formatWhen(run.startedAt)}</dd>
              </div>
              <div>
                <dt className="text-aura-muted">{t('stageRun.startedBy')}</dt>
                <dd className="m-0">{run.startedBy.name ?? t('runActivity.unknownUser')}</dd>
              </div>
            </dl>
            <p className="mb-0 mt-3">
              <Link className="text-sm text-[color:var(--aura-primary-ink)] underline" to={`/tenders/${tender.id}/stages/${encodeURIComponent(stage.id)}/activity`}>
                {t('stageRun.viewActivity')}
              </Link>
            </p>
          </Panel>
          <RunGraphPanel run={run} />
          {earlier.length > 0 ? (
            <Panel title={t('stageRun.earlierRuns')}>
              <ul className="m-0 list-disc space-y-1 ps-5 text-sm">
                {earlier.map((r) => (
                  <li key={r.id}>{t('stageRun.earlierRun', { workflow: r.workflowName ?? t('stages.detailsUnavailable'), status: statusLabel(r), when: formatWhen(r.startedAt) })}</li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </>
      )}
    </div>
  )
}
