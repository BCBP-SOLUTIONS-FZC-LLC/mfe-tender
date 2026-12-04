import { useState, type Dispatch, type SetStateAction } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  Field,
  LoadFailed,
  MessageBanner,
  PageHeader,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Select,
  TextArea,
  formatWhen,
} from '../components/ui'
import { APP_ID } from '../../shared/constants/app'
import { UpdateOnly } from '../features/tender/useTenderAccess'
import { useIntakePackages } from '../features/tender/useTenderData'
import { useDraft } from '../../shared/hooks/useDraft'
import { loadStoredIntake, planIntakeAcceptance, planIntakeRejection, storeIntake } from '../../application/use-cases/tender'
import type { IntakeItem } from '../../domain/entities/tender'
import { useTenderRepository, useTenderTelemetry } from '../features/tender/services'
import { card } from '../components/styles'

export default function IntakeInboxPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/intake')
  const t = useT(APP_ID)
  const { packages, loading, failed, error, reload } = useIntakePackages()
  const [keptEdits, setKeptEdits] = useState(() => loadStoredIntake(tenderRepository) !== undefined)
  const [items, setItemsState] = useState<IntakeItem[]>(() => loadStoredIntake(tenderRepository) ?? packages ?? [])
  const setItems: Dispatch<SetStateAction<IntakeItem[]>> = (action) => {
    setKeptEdits(true)
    setItemsState((prev) => {
      const next = typeof action === 'function' ? action(prev) : action
      storeIntake(tenderRepository, next)
      return next
    })
  }
  const [seenPackages, setSeenPackages] = useState(packages)
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? '')
  // Start from the selected package's values, whether the list came from storage or the load.
  const [classification, setClassification] = useState(items[0]?.proposedClassification ?? '')
  const [regime, setRegime] = useState(items[0]?.proposedRegime ?? '')
  if (packages !== seenPackages) {
    setSeenPackages(packages)
    if (packages && !keptEdits) {
      setItemsState(packages)
      const first = packages[0]
      if (first && !selectedId) {
        setSelectedId(first.id)
        setClassification(first.proposedClassification)
        setRegime(first.proposedRegime)
      }
    }
  }
  const selected = items.find((i) => i.id === selectedId) ?? null
  const [rejectReason, setRejectReason] = useDraft('intake.rejectReason', '')
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const pendingCount = items.filter((i) => i.status === 'Pending').length

  function selectItem(item: IntakeItem) {
    setSelectedId(item.id)
    setClassification(item.proposedClassification)
    setRegime(item.proposedRegime)
    setRejectReason('')
    setEditing(false)
    setMessage(null)
  }

  function accept() {
    if (!selected) return
    const decision = planIntakeAcceptance(items, selected.id, classification, regime)
    if (!decision.ok) {
      recordAction('intake_accept', 'failure')
      setMessage(decision.failure === 'already-decided' ? t('intake.alreadyDecided') : t('intake.classificationRequired'))
      return
    }
    recordAction('intake_accept', 'success')
    setItems(decision.items)
    setMessage(
      t('intake.accepted', {
        label: selected.packageLabel,
        classification: classificationLabel(classification),
        regime: regimeLabel(regime),
      }),
    )
  }

  function reject() {
    if (!selected) return
    const decision = planIntakeRejection(items, selected.id, rejectReason)
    if (!decision.ok) {
      recordAction('intake_reject', 'failure')
      setMessage(decision.failure === 'already-decided' ? t('intake.alreadyDecided') : t('intake.rejectReasonRequired'))
      return
    }
    recordAction('intake_reject', 'success')
    setItems(decision.items)
    setMessage(t('intake.rejected', { label: selected.packageLabel, reason: decision.reason }))
  }

  // Stored values stay the English code; only what is shown is translated. Unknown codes show as stored.
  function classificationLabel(value: string): string {
    if (value === 'Open Procurement') return t('intake.classOpen')
    if (value === 'Framework call-off') return t('intake.classFramework')
    if (value === 'Consultancy') return t('intake.classConsultancy')
    if (value === 'Design & build') return t('intake.classDesign')
    if (value === 'Supply only') return t('intake.classSupply')
    return value
  }

  function regimeLabel(value: string): string {
    if (value === 'Public Sector Procurement') return t('intake.regimePublic')
    if (value === 'Utilities') return t('intake.regimeUtilities')
    if (value === 'Private') return t('intake.regimePrivate')
    if (value === 'Defence') return t('intake.regimeDefence')
    return value
  }

  function statusLabel(value: IntakeItem['status']): string {
    if (value === 'Accepted') return t('intake.statusAccepted')
    if (value === 'Rejected') return t('intake.statusRejected')
    return t('intake.statusPending')
  }

  function sourceLabel(value: IntakeItem['source']): string {
    return value === 'email' ? t('intake.sourceEmail') : t('intake.sourceUpload')
  }

  return (
    <div>
      <PageHeader
        title={t('intake.title')}
        section={t('intake.section')}
        subtitle={t('intake.subtitle')}
        actions={<Badge tone="amber">{t('intake.pendingReview', { count: pendingCount })}</Badge>}
      />

      {message ? (
        <div className="mb-4">
          <MessageBanner tone="warning">{message}</MessageBanner>
        </div>
      ) : null}

      {failed ? <LoadFailed message={t('intake.loadFailed')} error={error} onRetry={reload} /> : null}
      {loading && items.length === 0 && !failed ? (
        <p className="text-sm text-aura-muted">{t('intake.loading')}</p>
      ) : items.length === 0 && failed ? null : (
      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectItem(item)}
              className={`w-full cursor-pointer rounded-[18px] border px-4 py-3 text-start shadow-dash transition-colors ${
                item.id === selectedId
                  ? 'border-aura-primary bg-aura-primary-soft/40'
                  : 'border-aura-border bg-aura-surface hover:bg-aura-hover'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-sm font-semibold text-aura-text">{item.packageLabel}</p>
                <Badge
                  tone={
                    item.status === 'Accepted'
                      ? 'green'
                      : item.status === 'Rejected'
                        ? 'red'
                        : 'neutral'
                  }
                >
                  {statusLabel(item.status)}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-aura-muted">
                {t('intake.itemMeta', { received: formatWhen(item.receivedAt), source: sourceLabel(item.source) })}
              </p>
            </button>
          ))}
        </div>

        {selected ? (
          <div className={`${card} space-y-4 p-4 shadow-sm`}>
            <div>
              <h2 className="m-0 text-base font-semibold text-aura-text">{selected.packageLabel}</h2>
              <p className="mt-1 text-sm text-aura-muted">
                {t('intake.received', { received: formatWhen(selected.receivedAt) })}
              </p>
              <p className="mt-0.5 text-sm text-aura-muted">
                {t('intake.sourceLabel')} <span>{sourceLabel(selected.source)}</span>
              </p>
            </div>

            <section className="rounded-lg border border-aura-border p-3">
              <h3 className="m-0 text-sm font-semibold">{t('intake.aiClassification')}</h3>
              <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-aura-muted">{t('intake.tenderType')}</dt>
                  <dd className="m-0 mt-0.5 font-medium">{classificationLabel(classification) || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">{t('intake.regime')}</dt>
                  <dd className="m-0 mt-0.5 font-medium">{regimeLabel(regime) || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">{t('intake.confidence')}</dt>
                  <dd className="m-0 mt-0.5 font-medium">{selected.confidence}%</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-lg border border-aura-border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-sm font-semibold">{t('intake.completeness')}</h3>
                <span className="text-sm font-semibold">{selected.completenessPercent}%</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={selected.completenessPercent} />
              </div>
              <h3 className="mb-0 mt-4 text-sm font-semibold">{t('intake.extractionProgress')}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {selected.extractionSteps.map((step) => (
                  <Badge
                    key={step.label}
                    tone={step.done ? 'green' : step.inProgress ? 'amber' : 'neutral'}
                  >
                    {step.label} {step.done ? '✓' : step.inProgress ? t('intake.inProgress') : ''}
                  </Badge>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-aura-border p-3 text-sm">
              <p className="m-0 font-semibold">
                {t('intake.uploadedDocuments', { count: selected.documents.length })}
              </p>
              <p className="mt-1 text-xs text-aura-muted">{selected.documents.slice(0, 6).join(', ')}
                {selected.documents.length > 6 ? '…' : ''}
              </p>
              <p className="mt-3 m-0 font-semibold">{t('intake.claimedRoles')}</p>
              <p className="mt-1 text-aura-muted">{selected.claimedRoles.join(' • ')}</p>
            </section>

            {editing ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('intake.tenderType')}>
                  <Select value={classification} onChange={setClassification}>
                    <option value="Open Procurement">{t('intake.classOpen')}</option>
                    <option value="Framework call-off">{t('intake.classFramework')}</option>
                    <option value="Consultancy">{t('intake.classConsultancy')}</option>
                    <option value="Design & build">{t('intake.classDesign')}</option>
                    <option value="Supply only">{t('intake.classSupply')}</option>
                  </Select>
                </Field>
                <Field label={t('intake.regime')}>
                  <Select value={regime} onChange={setRegime}>
                    <option value="Public Sector Procurement">{t('intake.regimePublic')}</option>
                    <option value="Utilities">{t('intake.regimeUtilities')}</option>
                    <option value="Private">{t('intake.regimePrivate')}</option>
                    <option value="Defence">{t('intake.regimeDefence')}</option>
                  </Select>
                </Field>
              </div>
            ) : null}

            <UpdateOnly>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={() => setEditing((v) => !v)}>
                  {editing ? t('intake.doneEditing') : t('intake.editClassification')}
                </SecondaryButton>
                <PrimaryButton onClick={accept}>{t('intake.accept')}</PrimaryButton>
                <SecondaryButton onClick={reject}>{t('intake.reject')}</SecondaryButton>
              </div>

              <Field label={t('intake.rejectReasonLabel')}>
                <TextArea
                  value={rejectReason}
                  onChange={setRejectReason}
                  placeholder={t('intake.rejectReasonPlaceholder')}
                />
              </Field>
            </UpdateOnly>
          </div>
        ) : (
          <p className="text-sm text-aura-muted">{t('intake.selectPackage')}</p>
        )}
      </div>
      )}
    </div>
  )
}
