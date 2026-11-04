import { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  LifecycleRail,
  MessageBanner,
  MetricTile,
  Panel,
  PrimaryButton,
  SecondaryButton,
  TextArea,
} from '../../components/tender/ui'
import type { TenderDetail } from '../../types/tender'

export default function TenderOverviewPage() {
  const { slug = 'demo', tenderId = '' } = useParams()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [message, setMessage] = useState<string | null>(null)
  const [outcome, setOutcome] = useState('')
  const [withdrawReason, setWithdrawReason] = useState('')
  const base = `/t/${slug}/tenders/${tenderId}`

  return (
    <div className="space-y-4">
      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile label="Deadline Countdown" value={`${Math.max(0, Math.ceil((new Date(tender.submissionDeadline).getTime() - Date.now()) / 86_400_000))} Days Remaining`} />
        <MetricTile label="Lifecycle Status" value={tender.stageName} hint={tender.statusLabel} />
        <MetricTile
          label="Restriction Status"
          value={tender.restricted ? 'Restricted' : 'Open'}
          tone={tender.restricted ? 'danger' : 'success'}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile label="Open Gaps" value={tender.gapOpenCount} />
        <MetricTile label="Clarifications" value={`${tender.clarificationPendingCount} Pending`} />
        <MetricTile
          label="Deliverables"
          value={`${tender.deliverablesComplete} / ${tender.deliverablesTotal} Complete`}
        />
      </div>

      <Panel title="Lifecycle Timeline">
        <LifecycleRail steps={tender.timeline} />
      </Panel>

      <div className="grid gap-3 md:grid-cols-3">
        <Panel
          title="My Tasks"
          actions={
            <Link to={`${base}/stages`} className="text-xs text-aura-primary no-underline">
              Open
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">{tender.myTaskCount} Open</p>
          <ul className="mt-3 m-0 space-y-1.5 p-0 list-none text-sm">
            {tender.userTasks.slice(0, 4).map((task) => (
              <li key={task.id} className="flex justify-between gap-2">
                <span>{task.title}</span>
                <span className="text-xs text-aura-muted">{task.due}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="KTI Snapshot"
          actions={
            <Link to={`${base}/key-information`} className="text-xs text-aura-primary no-underline">
              View
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">
            {tender.ktiFound}/{tender.ktiTotal} Found
          </p>
          <ul className="mt-3 m-0 space-y-1.5 p-0 list-none text-sm">
            {tender.ktiHighlights.map((item) => (
              <li key={item.label} className="flex justify-between gap-2">
                <span className="text-aura-muted">{item.label}</span>
                <span className="font-medium">{item.value}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Evidence Coverage"
          actions={
            <Link to={`${base}/deliverables`} className="text-xs text-aura-primary no-underline">
              Open
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">{tender.evidenceVerifiedPercent}% Verified</p>
          <p className="mt-2 text-sm text-aura-muted">{tender.deliverableEvidence}</p>
          <p className="mt-1 text-xs text-aura-muted">Grade {tender.evidenceGrade}</p>
        </Panel>
      </div>

      <Panel title="Authorized Actions">
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => setMessage('Workflow assignment sheet opened (mock).')}>
              Assign workflow
            </SecondaryButton>
            <SecondaryButton
              onClick={() => setMessage('Restriction flow → see Restrictions.')}
            >
              Restrict tender
            </SecondaryButton>
            <SecondaryButton onClick={() => setMessage('Ownership reassignment opened (mock).')}>
              Reassign ownership
            </SecondaryButton>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-aura-border p-2">
              <label className="block text-xs font-medium text-aura-muted">Record outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full rounded-md border border-aura-border px-2 py-1.5 text-sm"
              >
                <option value="">Select…</option>
                <option>Awarded</option>
                <option>Lost</option>
                <option>No response</option>
              </select>
              <PrimaryButton
                onClick={() =>
                  setMessage(outcome ? `Outcome recorded: ${outcome}` : 'Select an outcome first.')
                }
              >
                Save outcome
              </PrimaryButton>
            </div>
            <div className="space-y-2 rounded-lg border border-aura-border p-2">
              <TextArea
                value={withdrawReason}
                onChange={setWithdrawReason}
                placeholder="Withdrawal reason…"
                rows={2}
              />
              <SecondaryButton
                onClick={() =>
                  setMessage(
                    withdrawReason.trim()
                      ? `Withdrawal requested: ${withdrawReason.trim()}`
                      : 'Withdrawal requires a reason.',
                  )
                }
              >
                Withdraw tender
              </SecondaryButton>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  )
}
