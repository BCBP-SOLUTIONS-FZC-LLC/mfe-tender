import { useState } from 'react'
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
import { DeleteOnly, UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function DeliverablesPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/deliverables')
  const t = useT(APP_ID)
  const [items, setItems] = useEditableList('deliverables', () => listDeliverables(tenderRepository))
  const [abandonId, setAbandonId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('deliverables.title')}
        subtitle={t('deliverables.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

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
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">{t('deliverables.evidenceQuality')}</dt>
                <dd className="m-0 font-medium">{item.evidenceQuality}%</dd>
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
            <p className="mt-3 m-0 text-xs text-aura-muted">
              {t('deliverables.dependencies', {
                list: item.dependencies.join(', ') || t('deliverables.noDependencies'),
              })}
            </p>
            <UpdateOnly>
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton
                onClick={() =>
                  setMessage(t('deliverables.openSectionsMessage', { name: item.name }))
                }
              >
                {t('deliverables.openSections')}
              </SecondaryButton>
              {item.canGenerate ? (
                <SecondaryButton
                  onClick={() => setMessage(t('deliverables.generationRequested', { name: item.name }))}
                >
                  {t('deliverables.requestGeneration')}
                </SecondaryButton>
              ) : null}
              <DeleteOnly>
              <SecondaryButton onClick={() => setAbandonId(item.id)}>{t('deliverables.abandon')}</SecondaryButton>
              </DeleteOnly>
            </div>
            </UpdateOnly>
          </Panel>
        ))}
      </div>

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
