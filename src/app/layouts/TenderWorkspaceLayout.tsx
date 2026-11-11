import { NavLink, Outlet, useParams } from 'react-router-dom'
import {
  ClarificationCard,
  DeadlineCountdown,
  FreshnessIndicator,
  GapCard,
  LifecycleRail,
  LoadFailed,
  PermissionState,
  RestrictionBadge,
} from '../../presentation/components/ui'
import { formatNumber } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../../shared/constants/app'
import { useTenderDetail } from '../../presentation/features/tender/useTenderData'

function tabClass({ isActive }: { isActive: boolean }) {
  return `whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
    isActive
      ? 'bg-aura-primary-soft text-[color:var(--aura-primary-on-soft)]'
      : 'text-aura-muted hover:bg-aura-hover hover:text-aura-text'
  }`
}

export default function TenderWorkspaceLayout() {
  const { tenderId = '' } = useParams()
  const { tender, loading, missing, failed, error, reload } = useTenderDetail(tenderId)
  const t = useT(APP_ID)
  const base = `/tenders/${tenderId}`

  const primaryNav = [
    { to: '', label: t('workspace.navOverview'), end: true },
    { to: 'documents', label: t('workspace.navDocuments') },
    { to: 'key-information', label: t('workspace.navKti') },
    { to: 'risk', label: t('workspace.navRisk') },
    { to: 'stages', label: t('workspace.navStages') },
    { to: 'deliverables', label: t('workspace.navDeliverables') },
  ]

  const trackingNav = [
    { to: 'gaps', label: t('workspace.navGaps') },
    { to: 'clarifications', label: t('workspace.navClarifications') },
    { to: 'decisions', label: t('workspace.navDecisions') },
    { to: 'submission', label: t('workspace.navSubmission') },
    { to: 'access', label: t('workspace.navRestrictions') },
    { to: 'activity', label: t('workspace.navActivity') },
  ]

  if (loading) {
    return (
      <div className="rounded-xl border border-aura-border bg-aura-surface p-8 text-center text-sm text-aura-muted">
        {t('workspace.loading')}
      </div>
    )
  }

  if (failed) {
    return <LoadFailed message={t('load.tenderFailed')} error={error} onRetry={reload} />
  }

  if (missing || !tender) {
    return (
      <div className="rounded-xl border border-aura-border bg-aura-surface p-8 text-center text-sm text-aura-muted">
        {t('workspace.notFound')}
      </div>
    )
  }

  if (tender.permissionDenied) {
    return <PermissionState />
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-aura-border bg-aura-surface shadow-sm">
        <div className="border-b border-aura-border px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="m-0 font-mono text-xs font-semibold uppercase tracking-wide text-aura-muted">
                  {tender.reference}
                </p>
                <span className="text-aura-border">|</span>
                <h1 className="m-0 text-base font-semibold text-aura-text">{tender.title}</h1>
                <RestrictionBadge restricted={tender.restricted} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-aura-muted">
                <span>
                  {t('workspace.clientLabel')} <strong className="font-medium text-aura-text">{tender.client}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  {t('workspace.deadlineLabel')} <DeadlineCountdown iso={tender.submissionDeadline} compact />
                </span>
              </div>
              <p className="mt-1 text-sm text-aura-text">
                {t('workspace.statusLabel')} <strong>{tender.statusLabel}</strong>
                <span className="text-aura-muted">{t('workspace.stageSuffix', { stage: tender.stageName })}</span>
                {tender.restricted ? <span className="ms-2" aria-hidden>⚠️</span> : null}
              </p>
            </div>
            <FreshnessIndicator at={tender.evidenceFreshness} />
          </div>
        </div>

        <div className="border-b border-aura-border px-4 py-3">
          <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
            {t('workspace.lifecycle')}
          </p>
          <LifecycleRail steps={tender.timeline} />
        </div>

        <div className="grid gap-3 px-4 py-3 sm:grid-cols-3">
          <GapCard
            count={tender.gapCount}
            openCount={tender.gapOpenCount}
            bySeverity={t('workspace.gapsBySeverity')}
          />
          <ClarificationCard
            count={tender.clarificationCount}
            pending={tender.clarificationPendingCount}
          />
          <div className="rounded-lg border border-aura-border bg-aura-canvas px-3 py-2.5">
            <p className="m-0 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
              {t('workspace.tasks')}
            </p>
            <p className="m-0 mt-1 text-xl font-semibold text-aura-text">
              {t('workspace.assignedToYou', { count: formatNumber(tender.myTaskCount) })}
            </p>
            <p className="m-0 text-xs text-aura-muted">{t('workspace.workspaceActions')}</p>
          </div>
        </div>
      </div>

      <nav className="flex flex-wrap items-center gap-1 overflow-x-auto pb-1" aria-label={t('workspace.navLabel')}>
        {primaryNav.map((item) => (
          <NavLink
            key={item.label}
            to={item.to === '' ? base : `${base}/${item.to}`}
            end={item.end}
            className={tabClass}
          >
            {item.label}
          </NavLink>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-aura-border sm:inline-block" aria-hidden />
        {trackingNav.map((item) => (
          <NavLink key={item.label} to={`${base}/${item.to}`} className={tabClass}>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ tender }} />
    </div>
  )
}
