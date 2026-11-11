import { useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Field,
  LifecycleRail,
  MessageBanner,
  MetricTile,
  Panel,
  PrimaryButton,
  SecondaryButton,
  Select,
  TextArea,
  TextInput,
  daysRemaining,
  formatDate,
} from '../../components/ui'
import { assignWorkflow, reassignOwner, recordOutcome, withdrawTender } from '../../../application/use-cases/tender'
import type { TenderDetail } from '../../../domain/entities/tender'
import { APP_ID } from '../../../shared/constants/app'
import { DeleteOnly, UpdateOnly } from '../../features/tender/useTenderAccess'
import { useDraft } from '../../../shared/hooks/useDraft'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function TenderOverviewPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId')
  const t = useT(APP_ID)
  const navigate = useNavigate()
  const { tenderId = '' } = useParams()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [message, setMessage] = useState<string | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const [workflow, setWorkflow] = useDraft('overview.workflow', tender.workflowName ?? 'Government Tender Review V5')
  const [reassignOpen, setReassignOpen] = useState(false)
  const [owner, setOwner] = useDraft('overview.owner', '')
  const [outcome, setOutcome] = useDraft('overview.outcome', '')
  const [withdrawReason, setWithdrawReason] = useDraft('overview.withdrawReason', '')
  const [now] = useState(() => Date.now())
  const base = `/tenders/${tenderId}`


  // Stored values stay the English code; only what is shown is translated.
  function workflowLabel(value: string): string {
    if (value === 'Government Tender Review V5') return t('overview.workflowGovernment')
    if (value === 'Commercial Fast-Track V2') return t('overview.workflowCommercial')
    if (value === 'Technical Deep Dive V3') return t('overview.workflowTechnical')
    return value
  }

  function outcomeLabel(value: string): string {
    if (value === 'Awarded') return t('overview.outcomeAwarded')
    if (value === 'Lost') return t('overview.outcomeLost')
    if (value === 'No response') return t('overview.outcomeNone')
    return value
  }
  return (
    <div className="space-y-4">
      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile label={t('overview.deadlineCountdown')} value={daysRemaining(tender.submissionDeadline, now)} />
        <MetricTile label={t('overview.lifecycleStatus')} value={tender.stageName} hint={tender.statusLabel} />
        <MetricTile
          label={t('overview.restrictionStatus')}
          value={tender.restricted ? t('overview.restricted') : t('overview.open')}
          tone={tender.restricted ? 'danger' : 'success'}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <MetricTile label={t('overview.openGaps')} value={tender.gapOpenCount} />
        <MetricTile
          label={t('overview.clarifications')}
          value={t('overview.clarificationsPending', { n: tender.clarificationPendingCount })}
        />
        <MetricTile
          label={t('overview.deliverables')}
          value={t('overview.deliverablesComplete', {
            done: tender.deliverablesComplete,
            total: tender.deliverablesTotal,
          })}
        />
      </div>

      <Panel title={t('overview.lifecycleTimeline')}>
        <LifecycleRail steps={tender.timeline} />
      </Panel>

      <div className="grid gap-3 md:grid-cols-3">
        <Panel
          title={t('overview.myTasks')}
          actions={
            <Link to={`${base}/stages`} className="text-xs text-[color:var(--aura-primary-ink)] no-underline">
              {t('overview.openLink')}
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">{t('overview.tasksOpen', { n: tender.myTaskCount })}</p>
          <ul className="mt-3 m-0 space-y-1.5 p-0 list-none text-sm">
            {tender.userTasks.slice(0, 4).map((task) => (
              <li key={task.id} className="flex justify-between gap-2">
                <span>{task.title}</span>
                <span className="text-xs text-aura-muted">{formatDate(task.due)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title={t('overview.ktiSnapshot')}
          actions={
            <Link to={`${base}/key-information`} className="text-xs text-[color:var(--aura-primary-ink)] no-underline">
              {t('overview.view')}
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">
            {t('overview.ktiFound', { found: tender.ktiFound, total: tender.ktiTotal })}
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
          title={t('overview.evidenceCoverage')}
          actions={
            <Link to={`${base}/deliverables`} className="text-xs text-[color:var(--aura-primary-ink)] no-underline">
              {t('overview.openLink')}
            </Link>
          }
        >
          <p className="m-0 text-2xl font-semibold">
            {t('overview.verifiedPercent', { n: tender.evidenceVerifiedPercent })}
          </p>
          <p className="mt-2 text-sm text-aura-muted">{tender.deliverableEvidence}</p>
          <p className="mt-1 text-xs text-aura-muted">{t('overview.grade', { grade: tender.evidenceGrade })}</p>
        </Panel>
      </div>

      <Panel title={t('overview.authorizedActions')}>
        <UpdateOnly>
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setAssignOpen((open) => !open)}>
                {t('overview.assignWorkflow')}
              </SecondaryButton>
              <SecondaryButton onClick={() => navigate(`${base}/access`)}>
                {t('overview.restrictTender')}
              </SecondaryButton>
              <SecondaryButton onClick={() => setReassignOpen((open) => !open)}>
                {t('overview.reassignOwnership')}
              </SecondaryButton>
            </div>
            {assignOpen ? (
              <div className="space-y-2">
                <p className="m-0 text-sm font-medium">{t('overview.assignSheet')}</p>
                {tender.workflowName ? (
                  <p className="m-0 text-xs text-aura-muted">{t('overview.currentWorkflow', { name: workflowLabel(tender.workflowName) })}</p>
                ) : null}
                <Field label={t('overview.workflow')}>
                <Select value={workflow} onChange={setWorkflow}>
                  <option value="Government Tender Review V5">{t('overview.workflowGovernment')}</option>
                  <option value="Commercial Fast-Track V2">{t('overview.workflowCommercial')}</option>
                  <option value="Technical Deep Dive V3">{t('overview.workflowTechnical')}</option>
                </Select>
                </Field>
                <PrimaryButton
                  onClick={() => {
                    assignWorkflow(tenderRepository, tender.id, workflow)
                    setMessage(t('overview.workflowAssigned', { name: workflowLabel(workflow) }))
                  }}
                >
                  {t('overview.saveWorkflow')}
                </PrimaryButton>
              </div>
            ) : null}
            {reassignOpen ? (
              <div className="space-y-2">
                <TextInput label={t('overview.newOwner')} value={owner} onChange={setOwner} />
                <PrimaryButton
                  onClick={() => {
                    const decision = reassignOwner(tenderRepository, tender.id, owner)
                    if (!decision.ok) {
                      setMessage(t('overview.ownerRequired'))
                      return
                    }
                    setOwner('')
                    setMessage(t('overview.reassigned', { name: decision.name }))
                  }}
                >
                  {t('overview.saveOwner')}
                </PrimaryButton>
              </div>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-aura-border p-2">
              <label htmlFor="tender-outcome" className="block text-xs font-medium text-aura-muted">
                {t('overview.recordOutcome')}
              </label>
              <select
                id="tender-outcome"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full rounded-md border border-aura-border px-2 py-1.5 text-sm"
              >
                <option value="">{t('overview.selectPlaceholder')}</option>
                <option value="Awarded">{t('overview.outcomeAwarded')}</option>
                <option value="Lost">{t('overview.outcomeLost')}</option>
                <option value="No response">{t('overview.outcomeNone')}</option>
              </select>
              <PrimaryButton
                onClick={() => {
                  const decision = recordOutcome(tenderRepository, tender.id, outcome)
                  if (!decision.ok) {
                    setMessage(t('overview.selectOutcomeFirst'))
                    return
                  }
                  setMessage(t('overview.outcomeRecorded', { outcome: outcomeLabel(decision.statusLabel) }))
                }}
              >
                {t('overview.saveOutcome')}
              </PrimaryButton>
            </div>
            <div className="space-y-2 rounded-lg border border-aura-border p-2">
              <TextArea
                value={withdrawReason}
                onChange={setWithdrawReason}
                placeholder={t('overview.withdrawalPlaceholder')}
                rows={2}
              />
              <DeleteOnly>
              <SecondaryButton
                onClick={() => {
                  const decision = withdrawTender(tenderRepository, tender.id, withdrawReason)
                  if (!decision.ok) {
                    recordAction('tender_withdraw', 'failure')
                    setMessage(t('overview.withdrawalRequiresReason'))
                    return
                  }
                  recordAction('tender_withdraw', 'success')
                  setMessage(t('overview.withdrawalRequested', { reason: decision.reason }))
                }}
              >
                {t('overview.withdrawTender')}
              </SecondaryButton>
              </DeleteOnly>
            </div>
          </div>
        </div>
        </UpdateOnly>
      </Panel>
    </div>
  )
}
