import { NavLink, Outlet, useParams } from 'react-router-dom'
import {
  ClarificationCard,
  DeadlineCountdown,
  FreshnessIndicator,
  GapCard,
  LifecycleRail,
  PermissionState,
  RestrictionBadge,
} from '../components/tender/ui'
import { getTenderDetail } from '../mocks/tenders'

const PRIMARY_NAV = [
  { to: '', label: 'Overview', end: true },
  { to: 'documents', label: 'Documents' },
  { to: 'key-information', label: 'KTI' },
  { to: 'risk', label: 'Risk & Bid' },
  { to: 'stages', label: 'Stages' },
  { to: 'deliverables', label: 'Deliverables' },
]

const TRACKING_NAV = [
  { to: 'gaps', label: 'Gaps' },
  { to: 'clarifications', label: 'Clarifications' },
  { to: 'decisions', label: 'Decisions' },
  { to: 'submission', label: 'Submission Record' },
  { to: 'access', label: 'Restrictions' },
  { to: 'activity', label: 'Activity' },
]

function tabClass({ isActive }: { isActive: boolean }) {
  return `whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
    isActive
      ? 'bg-aura-primary-soft text-aura-primary'
      : 'text-aura-muted hover:bg-aura-hover hover:text-aura-text'
  }`
}

export default function TenderWorkspaceLayout() {
  const { slug = 'demo', tenderId = '' } = useParams()
  const tender = getTenderDetail(tenderId)
  const base = `/t/${slug}/tenders/${tenderId}`

  if (!tender) {
    return (
      <div className="rounded-xl border border-aura-border bg-aura-surface p-8 text-center text-sm text-aura-muted">
        Tender not found.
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
                  Client: <strong className="font-medium text-aura-text">{tender.client}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  Deadline: <DeadlineCountdown iso={tender.submissionDeadline} compact />
                </span>
              </div>
              <p className="mt-1 text-sm text-aura-text">
                Status: <strong>{tender.statusLabel}</strong>
                <span className="text-aura-muted"> • {tender.stageName} Stage</span>
                {tender.restricted ? <span className="ml-2" aria-hidden>⚠️</span> : null}
              </p>
            </div>
            <FreshnessIndicator at={tender.evidenceFreshness} />
          </div>
        </div>

        <div className="border-b border-aura-border px-4 py-3">
          <p className="mb-2 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
            Lifecycle
          </p>
          <LifecycleRail steps={tender.timeline} />
        </div>

        <div className="grid gap-3 px-4 py-3 sm:grid-cols-3">
          <GapCard
            count={tender.gapCount}
            openCount={tender.gapOpenCount}
            bySeverity="Open gaps by severity"
          />
          <ClarificationCard
            count={tender.clarificationCount}
            pending={tender.clarificationPendingCount}
          />
          <div className="rounded-lg border border-aura-border bg-aura-canvas px-3 py-2.5">
            <p className="m-0 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
              Tasks
            </p>
            <p className="m-0 mt-1 text-xl font-semibold text-aura-text">
              {tender.myTaskCount} Assigned to You
            </p>
            <p className="m-0 text-xs text-aura-muted">Workspace actions</p>
          </div>
        </div>
      </div>

      <nav className="flex flex-wrap items-center gap-1 overflow-x-auto pb-1" aria-label="Tender workspace">
        {PRIMARY_NAV.map((item) => (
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
        {TRACKING_NAV.map((item) => (
          <NavLink key={item.label} to={`${base}/${item.to}`} className={tabClass}>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ tender }} />
    </div>
  )
}
