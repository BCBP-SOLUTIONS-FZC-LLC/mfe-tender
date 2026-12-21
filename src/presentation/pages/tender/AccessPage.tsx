import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useRouteTemplate, useStepUp, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Field, MessageBanner, PageHeader, Panel, PrimaryButton, RestrictionBadge, SecondaryButton, TextArea, formatWhen } from '../../components/ui'
import { restrictTender } from '../../../application/use-cases/tender'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useDraft } from '../../../shared/hooks/useDraft'
import { useActorName } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import type { TenderDetail } from '../../../domain/entities/tender'
import type { StepUpAction } from '../../../domain/events/tender-events'
import { useTenderAccessPort, useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import AiAccessDiagnosis from './AiAccessDiagnosis'
import FixtureGrantsPanels from './FixtureGrantsPanels'
import LiveGrantsPanels from './LiveGrantsPanels'

export default function AccessPage() {
  const tenderRepository = useTenderRepository()
  const access = useTenderAccessPort()
  const { recordAction, recordStepUpRequired } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/access')
  const t = useT(APP_ID)
  const stepUp = useStepUp()
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [restricted, setRestricted] = useState(tender.restricted)
  const [confirmRestrict, setConfirmRestrict] = useState(false)
  const [restrictReason, setRestrictReason] = useDraft('access.restrictReason', '')
  const [message, setMessage] = useState<string | null>(null)
  const actor = useActorName()

  /** Approver actions on access need a fresh MFA login: false (and re-authentication starts) when it is too old. */
  function freshLogin(action: StepUpAction): boolean {
    if (!stepUp.needed) return true
    recordStepUpRequired(action)
    setMessage(t('access.stepUpRequired'))
    void stepUp.reauthenticate()
    return false
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('access.title')}
        subtitle={t('access.subtitle')}
      />

      {message ? <MessageBanner tone="warning">{message}</MessageBanner> : null}

      <Panel title={t('access.statusPanel')}>
        <div className="flex flex-wrap items-center gap-3">
          <RestrictionBadge restricted={restricted} />
          {restricted ? (
            <span className="text-lg font-bold tracking-wide text-red-700">{t('access.restricted')}</span>
          ) : null}
        </div>
        {restricted ? (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-aura-muted">{t('access.appliedOn')}</dt>
              <dd className="m-0 mt-0.5">
                {tender.restrictedAt ? formatWhen(tender.restrictedAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-aura-muted">{t('access.appliedBy')}</dt>
              <dd className="m-0 mt-0.5">{tender.restrictedBy ?? '—'}</dd>
            </div>
          </dl>
        ) : (
          <div className="mt-3">
          <UpdateOnly>
            <PrimaryButton onClick={() => setConfirmRestrict(true)}>{t('access.markRestricted')}</PrimaryButton>
          </UpdateOnly>
          </div>
        )}
        {restricted ? (
          <p className="mt-3 text-xs text-aura-muted">
            {t('access.irreversibleNote')}
          </p>
        ) : null}
      </Panel>

      {confirmRestrict ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-950">
          <p className="m-0 text-base font-semibold">{t('access.confirmTitle')}</p>
          <p className="mt-1 text-sm">{t('access.confirmWarning')}</p>
          <div className="mt-3">
            <Field label={t('access.reasonRequiredLabel')}>
              <TextArea value={restrictReason} onChange={setRestrictReason} rows={2} />
            </Field>
          </div>
          <div className="mt-3 flex gap-2">
            <PrimaryButton
              onClick={() => {
                if (!freshLogin('access_restrict')) return
                const decision = restrictTender(tenderRepository, tender.id, {
                  reason: restrictReason,
                  actor,
                  at: new Date().toISOString(),
                })
                if (!decision.ok) {
                  recordAction('access_restrict', 'failure')
                  setMessage(t('access.reasonRequired'))
                  return
                }
                recordAction('access_restrict', 'success')
                setRestricted(true)
                setConfirmRestrict(false)
                setMessage(t('access.markedRestricted', { reason: decision.reason }))
              }}
            >
              {t('access.confirm')}
            </PrimaryButton>
            <SecondaryButton onClick={() => setConfirmRestrict(false)}>{t('access.cancel')}</SecondaryButton>
          </div>
        </div>
      ) : null}

      {access?.live ? <LiveGrantsPanels tenderId={tender.id} freshLogin={freshLogin} notify={setMessage} /> : <FixtureGrantsPanels tenderId={tender.id} freshLogin={freshLogin} notify={setMessage} />}

      {restricted ? <AiAccessDiagnosis tenderId={tender.id} /> : null}
    </div>
  )
}
