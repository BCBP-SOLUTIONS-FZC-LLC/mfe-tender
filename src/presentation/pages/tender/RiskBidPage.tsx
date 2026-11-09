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
  TextInput,
} from '../../../components/tender/ui'
import { tenderRepository } from '../../../app/composition'
import { listRisks, planBidDecision } from '../../../application/tender'
import { APP_ID } from '../../../i18n'
import { recordAction, recordStepUpRequired } from '../../../metrics'
import { UpdateOnly } from '../../../hooks/useTenderAccess'
import { useReadFixture } from '../../../hooks/useTenderData'
import { useDraft } from '../../../hooks/useDraft'
import type { TenderDetail } from '../../../types/tender'

export default function RiskBidPage() {
  useRouteTemplate('/t/:slug/tenders/:tenderId/risk')
  const t = useT(APP_ID)
  const stepUp = useStepUp()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [choice, setChoice] = useDraft<'' | 'Bid' | 'No-Bid' | 'Reject'>('bid.choice', '')
  const [rationale, setRationale] = useDraft('bid.rationale', '')
  const [decider, setDecider] = useDraft('bid.decider', '')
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
    const decision = planBidDecision({ choice, rationale, decider })
    if (!decision.ok) {
      recordAction('bid_decision', 'failure')
      setMessage(decision.failure === 'choice-required' ? t('risk.choiceRequired') : t('risk.rationaleRequired'))
      return
    }
    recordAction('bid_decision', 'success')
    setMessage(t('risk.recorded', { choice: decision.choice, decider: decision.decider }))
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
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">{t('risk.advisoryOutcome')}</p>
            <p className="m-0 mt-1 text-2xl font-bold tracking-wide text-aura-primary">
              {tender.advisoryOutcome ?? 'BID'}
            </p>
          </div>
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">{t('risk.confidence')}</p>
            <p className="m-0 mt-1 text-2xl font-semibold">{formatNumber(tender.advisoryConfidence ?? 83)}%</p>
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
              <span>{t('risk.categoryRisk', { category: row.category })}</span>
              <Badge
                tone={
                  row.severity === 'High' || row.severity === 'Critical'
                    ? 'red'
                    : row.severity === 'Medium'
                      ? 'amber'
                      : 'green'
                }
              >
                {row.severity}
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
            {(['Bid', 'No-Bid', 'Reject'] as const).map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="bid-decision"
                  checked={choice === option}
                  onChange={() => setChoice(option)}
                />
                {option}
              </label>
            ))}
            <Field label={t('risk.rationaleLabel')}>
              <TextArea value={rationale} onChange={setRationale} placeholder={t('risk.rationalePlaceholder')} />
            </Field>
            <Field label={t('risk.decider')}>
              <TextInput value={decider} onChange={setDecider} placeholder={t('risk.deciderPlaceholder')} />
            </Field>
            <UpdateOnly>
              <PrimaryButton onClick={submit}>{t('risk.submit')}</PrimaryButton>
            </UpdateOnly>
          </div>
        </Panel>
      </div>
    </div>
  )
}
