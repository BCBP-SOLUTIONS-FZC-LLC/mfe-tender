import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  TextArea,
} from '../../components/ui'
import { listDeliverables, planDeliverableAbandon } from '../../../application/use-cases/tender'
import { rollUpTier, canGenerateWhole, isRunLive } from '../../../application/use-cases/tender'
import type { DeliverableItem } from '../../../domain/entities/tender'
import { TierBadge } from '../../components/llm'
import { DeleteOnly, UpdateOnly, useAiDrafting } from '../../features/tender/useTenderAccess'
import GenerateDialog from './GenerateDialog'
import { useWorkflowServices } from '../../features/workflow/services'
import { navigate } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { useEditableList } from '../../features/tender/useTenderData'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function DeliverablesPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/deliverables')
  const t = useT(APP_ID)
  const [stored, setItems] = useEditableList('deliverables', () => listDeliverables(tenderRepository))
  // Rows saved by an earlier build have no sections or eligibility: read them as empty and not generatable.
  // When the page opened: a recorded run older than the window is no longer shown as running.
  const [openedAt] = useState(() => Date.now())
  const items = stored.map((i) => ({ ...i, liveRun: isRunLive(i.liveRun, openedAt) ? i.liveRun : undefined, sections: (i.sections as DeliverableItem['sections'] | undefined) ?? [], eligibility: (i.eligibility as DeliverableItem['eligibility'] | undefined) ?? 'NOT_GENERATABLE' }))
  const { tenderId = '' } = useParams()
  const basePath = useWorkflowServices()?.basePath ?? ''
  const ai = useAiDrafting()
  const [generateId, setGenerateId] = useState<string | null>(null)
  const generating = items.find((i) => i.id === generateId)
  const [abandonId, setAbandonId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  function rollup(item: (typeof items)[number]) {
    const { tier, from } = rollUpTier(item.sections.map((s) => ({ title: s.title, tier: s.tier })))
    return { tier, lowest: from }
  }

  function generationLabel(state: NonNullable<(typeof items)[number]['sections'][number]['generationState']>): string {
    switch (state) {
      case 'pending':
        return t('deliverables.genPending')
      case 'generating':
        return t('deliverables.genGenerating')
      case 'complete':
        return t('deliverables.genComplete')
      case 'gap':
        return t('deliverables.genGap')
      default:
        return t('deliverables.genFailed')
    }
  }

  function reviewLabel(state: (typeof items)[number]['sections'][number]['reviewState']): string {
    switch (state) {
      case 'Draft':
        return t('deliverables.reviewDraft')
      case 'In review':
        return t('deliverables.reviewInReview')
      case 'Returned':
        return t('deliverables.reviewReturned')
      case 'Approved':
        return t('deliverables.reviewApproved')
      default:
        return t('deliverables.reviewAbandoned')
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('deliverables.title')}
        subtitle={t('deliverables.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <p className="m-0 text-xs text-aura-muted">{t('llm.tierAdvisory')}</p>

      <Panel title={t('deliverables.hierarchicalView')}>
        <ul className="m-0 space-y-3 p-0 list-none text-sm">
          {items.map((item) => (
            <li key={`tree-${item.id}`}>
              <p className="m-0 font-semibold text-aura-text">{item.name}</p>
              <ul className="mt-1 m-0 list-none space-y-0.5 border-s border-aura-border ps-4 text-aura-muted">
                {item.tiers.map((tier) => (
                  <li key={tier}>├── {tier}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <Panel
            key={item.id}
            title={item.name}
            actions={<Badge tone="blue">{item.department}</Badge>}
          >
            <p className="m-0 text-xs uppercase tracking-wide text-aura-muted">{t('deliverables.progress')}</p>
            <div className="mt-1">
              <ProgressBar value={item.progress} />
              <p className="mt-1 text-sm font-medium">{item.progress}%</p>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">{t('deliverables.sections')}</dt>
                <dd className="m-0 font-medium">
                  {t('deliverables.sectionsComplete', {
                    complete: item.sectionComplete,
                    count: item.sectionCount,
                  })}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-aura-muted">{t('deliverables.evidenceQuality')}</dt>
                <dd className="m-0 font-medium">
                  <TierBadge {...rollup(item)} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">{t('deliverables.comments')}</dt>
                <dd className="m-0 font-medium">{item.comments}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">{t('deliverables.correctionsOwed')}</dt>
                <dd className="m-0 font-medium">{item.owedCorrections}</dd>
              </div>
            </dl>
            <ul className="m-0 mt-3 space-y-1 p-0 list-none text-xs">
              {item.sections.map((section) => (
                <li key={section.ref} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{section.title}</span>
                  <TierBadge tier={section.tier} />
                  {section.generationState ? <Badge tone="blue">{generationLabel(section.generationState)}</Badge> : null}
                  <Badge>{reviewLabel(section.reviewState)}</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-3 m-0 text-xs text-aura-muted">
              {t('deliverables.dependencies', {
                list: item.dependencies.join(', ') || t('deliverables.noDependencies'),
              })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.liveRun ? (
                <SecondaryButton onClick={() => navigate('drafting', `${basePath}/drafting/tenders/${tenderId}/generations/${item.liveRun?.generationId}`)}>
                  {t('deliverables.runInProgress')}
                </SecondaryButton>
              ) : canGenerateWhole(item.eligibility) ? (
                ai.allowed ? (
                  <SecondaryButton disabled={ai.readOnly} title={ai.readOnly ? t('llm.readOnly') : undefined} onClick={() => setGenerateId(item.id)}>
                    {t('deliverables.generateWhole')}
                  </SecondaryButton>
                ) : null
              ) : null}
            </div>
            <UpdateOnly>
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton
                onClick={() =>
                  setMessage(t('deliverables.openSectionsMessage', { name: item.name }))
                }
              >
                {t('deliverables.openSections')}
              </SecondaryButton>
              <DeleteOnly>
              <SecondaryButton onClick={() => setAbandonId(item.id)}>{t('deliverables.abandon')}</SecondaryButton>
              </DeleteOnly>
            </div>
            </UpdateOnly>
          </Panel>
        ))}
      </div>

      {generating ? (
        <GenerateDialog
          deliverable={generating}
          tenderId={tenderId}
          onClose={() => setGenerateId(null)}
          onStarted={(handle) => {
            setItems((prev) => prev.map((i) => (i.id === generateId ? { ...i, liveRun: { generationId: handle.generationId, startedAt: Date.now() } } : i)))
            setGenerateId(null)
            const started = handle.replay ? t('deliverables.runResumed') : t('deliverables.runStarted', { name: generating.name })
            const clamp = handle.eligibility.clamped ? (handle.eligibility.clampReason ? t('llm.eligibilityClamped', { reason: handle.eligibility.clampReason }) : t('llm.eligibilityClampedNoReason')) : ''
            setMessage(clamp ? `${started} ${clamp}` : started)
          }}
        />
      ) : null}

      {abandonId ? (
        <Panel title={t('deliverables.abandonTitle')}>
          <p className="m-0 mb-2 text-sm text-aura-muted">
            {t('deliverables.abandonPrompt', { name: items.find((i) => i.id === abandonId)?.name ?? '' })}
          </p>
          <TextArea value={reason} onChange={setReason} placeholder={t('deliverables.reasonPlaceholder')} />
          <UpdateOnly>
          <div className="mt-3 flex gap-2">
            <PrimaryButton
              onClick={() => {
                const decision = planDeliverableAbandon(reason)
                if (!decision.ok) {
                  recordAction('deliverable_abandon', 'failure')
                  setMessage(t('deliverables.reasonRequired'))
                  return
                }
                recordAction('deliverable_abandon', 'success')
                setItems((prev) => prev.filter((i) => i.id !== abandonId))
                setMessage(t('deliverables.abandoned', { id: abandonId, reason: decision.reason }))
                setAbandonId(null)
                setReason('')
              }}
            >
              {t('deliverables.confirmAbandon')}
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                setAbandonId(null)
                setReason('')
              }}
            >
              {t('deliverables.cancel')}
            </SecondaryButton>
          </div>
          </UpdateOnly>
        </Panel>
      ) : null}
    </div>
  )
}
