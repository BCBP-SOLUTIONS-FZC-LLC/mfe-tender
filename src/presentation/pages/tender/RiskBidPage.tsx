import { useOutletContext } from 'react-router-dom'
import { useState } from 'react'
import { formatNumber } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useStepUp, useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  TextArea,
  formatWhen,
} from '../../components/ui'
import { listRisks, parseTier, recordBidDecision } from '../../../application/use-cases/tender'
import { APP_ID } from '../../../shared/constants/app'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useReadFixture } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import type { BidChoice, RiskItem, TenderDetail } from '../../../domain/entities/tender'
import { TierBadge } from '../../components/llm'
import { useActorName } from '../../../shared/hooks/useActor'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function RiskBidPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction, recordStepUpRequired } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/risk')
  const t = useT(APP_ID)
  const stepUp = useStepUp()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [choice, setChoice] = useDraft<'' | BidChoice>('bid.choice', '')
  const [rationale, setRationale] = useDraft('bid.rationale', '')
  const actor = useActorName()
  const [message, setMessage] = useState<string | null>(null)

  const risks = useReadFixture(() => listRisks(tenderRepository)) ?? []
  const matrix = (['Commercial', 'Contractual', 'Delivery'] as const).map((category) => {
    const group = risks.filter((r) => r.category === category)
    const top = [...group].sort((a, b) => {
      const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
      return rank[b.severity] - rank[a.severity]
    })[0]
    return { category, severity: top?.severity ?? 'Low' }
  })

  function submit() {
    if (stepUp.needed) {
      recordStepUpRequired('bid_decision')
      return
    }
    const decision = recordBidDecision(tenderRepository, tender.id, {
      choice,
      rationale,
      actor,
      at: new Date().toISOString(),
    })
    if (!decision.ok) {
      recordAction('bid_decision', 'failure')
      setMessage(decision.failure === 'choice-required' ? t('risk.choiceRequired') : t('risk.rationaleRequired'))
      return
    }
    recordAction('bid_decision', 'success')
    setChoice('')
    setRationale('')
    setMessage(t('risk.recorded', { choice: choiceLabel(decision.choice), decider: decision.decider }))
  }

  function choiceLabel(value: BidChoice): string {
    if (value === 'Bid') return t('risk.choiceBid')
    if (value === 'No-Bid') return t('risk.choiceNoBid')
    return t('risk.choiceReject')
  }

  function advisoryLabel(value: TenderDetail['advisoryOutcome']): string {
    if (value === 'BID') return t('risk.advisoryBid')
    if (value === 'NO-BID') return t('risk.advisoryNoBid')
    if (value === 'REJECT') return t('risk.advisoryReject')
    return '—'
  }

  function severityLabel(value: RiskItem['severity']): string {
    if (value === 'Critical') return t('risk.severityCritical')
    if (value === 'High') return t('risk.severityHigh')
    if (value === 'Medium') return t('risk.severityMedium')
    return t('risk.severityLow')
  }

  function categoryLabel(value: RiskItem['category']): string {
    if (value === 'Commercial') return t('risk.categoryCommercial')
    if (value === 'Contractual') return t('risk.categoryContractual')
    return t('risk.categoryDelivery')
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('risk.title')}
        subtitle={t('risk.subtitle')}
      />

      {stepUp.needed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span>{t('mfa.banner')}</span>
          <button type="button" onClick={() => void stepUp.reauthenticate()} className="cursor-pointer font-semibold underline">
            {t('mfa.reauthenticate')}
          </button>
        </div>
      ) : null}

      {message ? <MessageBanner tone="warning">{message}</MessageBanner> : null}

      <Panel title={t('risk.overallRecommendation')}>
        <p className="m-0 mb-3 flex items-center gap-2 text-xs uppercase text-aura-muted">
          {t('risk.evidenceTier')} <TierBadge tier={parseTier(tender.advisoryEvidenceTier)} />
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">{t('risk.advisoryOutcome')}</p>
            <p className="m-0 mt-1 text-2xl font-bold tracking-wide text-[color:var(--aura-primary-ink)]">
              {advisoryLabel(tender.advisoryOutcome)}
            </p>
          </div>
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">{t('risk.confidence')}</p>
            <p className="m-0 mt-1 text-2xl font-semibold">
              {tender.advisoryConfidence === undefined ? '—' : `${formatNumber(tender.advisoryConfidence)}%`}
            </p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            {t('risk.advisoryNotice')}
          </div>
        </div>
      </Panel>

      <Panel title={t('risk.riskMatrix')}>
        <div className="grid gap-2 sm:grid-cols-3">
          {matrix.map((row) => (
            <div
              key={row.category}
              className="flex items-center justify-between rounded-lg border border-aura-border px-3 py-3 text-sm"
            >
              <span>{t('risk.categoryRisk', { category: categoryLabel(row.category) })}</span>
              <Badge
                tone={
                  row.severity === 'High' || row.severity === 'Critical'
                    ? 'red'
                    : row.severity === 'Medium'
                      ? 'amber'
                      : 'green'
                }
              >
                {severityLabel(row.severity)}
              </Badge>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('risk.evidencePanel')}>
          <ul className="m-0 list-disc space-y-2 ps-5 text-sm">
            {risks.flatMap((r) => [r.evidence, ...(r.departmentInput ? [r.departmentInput] : [])])
              .slice(0, 5)
              .map((item) => (
                <li key={item}>{item}</li>
              ))}
          </ul>
        </Panel>

        <Panel title={t('risk.decisionSection')}>
          <div className="space-y-3">
            {tender.bidDecision ? (
              <div className="rounded-lg border border-aura-border px-3 py-2 text-sm">
                <p className="m-0 font-semibold">
                  {t('risk.currentDecision', { choice: choiceLabel(tender.bidDecision) })}
                </p>
                <p className="m-0 mt-1 text-aura-muted">
                  {t('risk.decidedBy', {
                    decider: tender.bidDecidedBy ?? '—',
                    at: tender.bidDecidedAt ? formatWhen(tender.bidDecidedAt) : '—',
                  })}
                </p>
                {tender.bidRationale ? <p className="m-0 mt-1">{tender.bidRationale}</p> : null}
              </div>
            ) : null}
            {(['Bid', 'No-Bid', 'Reject'] as const).map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="bid-decision"
                  checked={choice === option}
                  onChange={() => setChoice(option)}
                />
                {choiceLabel(option)}
              </label>
            ))}
            <Field label={t('risk.rationaleLabel')}>
              <TextArea value={rationale} onChange={setRationale} placeholder={t('risk.rationalePlaceholder')} />
            </Field>
            <p className="m-0 text-sm">
              <span className="text-aura-muted">{t('risk.decider')}</span> <strong>{actor}</strong>
            </p>
            <UpdateOnly>
              <PrimaryButton onClick={submit}>{t('risk.submit')}</PrimaryButton>
            </UpdateOnly>
          </div>
        </Panel>
      </div>
    </div>
  )
}
