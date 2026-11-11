import { useMemo, useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  Field,
  MessageBanner,
  MetricTile,
  PageHeader,
  Panel,
  SecondaryButton,
  Select,
  TextInput,
} from '../../components/ui'
import { listKtiFields, planKtiNotApplicable, planKtiOutcome, planKtiReextract, planKtiValue } from '../../../application/use-cases/tender'
import type { KtiField, KtiGroup, KtiOutcome } from '../../../domain/entities/tender'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useActorName } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository } from '../../features/tender/services'

const GROUPS: KtiGroup[] = [
  'Submission mechanics',
  'Commercial terms',
  'Risk / liability',
  'Legal / jurisdictional',
  'Delivery obligations',
  'Correspondence',
]

export default function KeyInformationPage() {
  const tenderRepository = useTenderRepository()
  useRouteTemplate('/t/:slug/tenders/:tenderId/key-information')
  const t = useT(APP_ID)
  const [fields, setFields] = useEditableList('key-information', () => listKtiFields(tenderRepository))
  const [groupFilter, setGroupFilter] = useState<'all' | KtiGroup>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const actor = useActorName()

  const visible = useMemo(
    () => (groupFilter === 'all' ? fields : fields.filter((f) => f.group === groupFilter)),
    [fields, groupFilter],
  )

  const grouped = useMemo(() => {
    return GROUPS.map((g) => [g, visible.filter((f) => f.group === g)] as const).filter(
      ([, list]) => list.length > 0,
    )
  }, [visible])

  const found = fields.filter((f) => f.outcome === 'Found').length
  const missing = fields.filter((f) => f.outcome === 'Not found').length
  const na = fields.filter((f) => f.outcome === 'Not applicable').length
  const accuracy = Math.round((found / Math.max(fields.length - na, 1)) * 100)
  const selected = fields.find((f) => f.id === selectedId) ?? null

  function updateField(id: string, patch: Partial<KtiField>) {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('keyInfo.title')}
        subtitle={t('keyInfo.subtitle', { count: fields.length })}
        actions={
          <Field label={t('keyInfo.group')}>
            <Select value={groupFilter} onChange={(v) => setGroupFilter(v as 'all' | KtiGroup)}>
              <option value="all">{t('keyInfo.allGroups')}</option>
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
        }
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label={t('keyInfo.metricFound')} value={found} tone="success" />
        <MetricTile label={t('keyInfo.metricMissing')} value={missing} tone="warning" />
        <MetricTile label={t('keyInfo.metricNotApplicable')} value={na} />
        <MetricTile label={t('keyInfo.metricAccuracy')} value={`${accuracy}%`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          {grouped.map(([group, list]) => (
            <Panel key={group} title={`${group} (${list.length})`}>
              <div className="space-y-3">
                {list.map((field) => (
                  <div
                    key={field.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(field.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(field.id)
                    }}
                    className={`w-full cursor-pointer rounded-lg border p-3 text-start transition-colors ${
                      selectedId === field.id
                        ? 'border-aura-primary bg-aura-primary-soft/30'
                        : 'border-aura-border hover:bg-aura-hover'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="m-0 text-sm font-semibold">{field.label}</p>
                        <p className="mt-1 text-sm text-aura-text">
                          {t('keyInfo.valuePrefix')} <strong>{field.value || '—'}</strong>
                        </p>
                      </div>
                      <Badge
                        tone={
                          field.outcome === 'Found'
                            ? 'green'
                            : field.outcome === 'Not applicable'
                              ? 'neutral'
                              : 'amber'
                        }
                      >
                        {field.outcome === 'Found' ? t('keyInfo.foundBadge') : field.outcome}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-aura-muted">
                      {t('keyInfo.sourcePrefix')}{' '}
                      {field.sourceDocument
                        ? t('keyInfo.sourceReference', {
                            document: field.sourceDocument,
                            page: String(field.sourcePage),
                            clause: String(field.sourceClause),
                          })
                        : '—'}
                    </p>
                    <p className="mt-1 text-xs text-aura-muted">
                      {t('keyInfo.extractedByPrefix')}{' '}
                      {field.extractedBy
                        ? field.correctedBy
                          ? t('keyInfo.extractedAndCorrected', {
                              extractedBy: field.extractedBy,
                              correctedBy: field.correctedBy,
                            })
                          : field.extractedBy
                        : '—'}
                    </p>
                    {field.translated ? (
                      <p className="mt-1 text-xs text-aura-muted">
                        {t('keyInfo.translatedFrom', {
                          language: field.sourceLanguage ?? t('keyInfo.sourceLanguageFallback'),
                        })}
                      </p>
                    ) : null}
                    <UpdateOnly>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <SecondaryButton
                        onClick={() => {
                          setSelectedId(field.id)
                          setMessage(t('keyInfo.editMode', { label: field.label }))
                        }}
                      >
                        {t('keyInfo.edit')}
                      </SecondaryButton>
                      <SecondaryButton
                        onClick={() => {
                          updateField(field.id, planKtiNotApplicable(actor))
                          setMessage(t('keyInfo.markedNotApplicable', { id: field.id }))
                        }}
                      >
                        {t('keyInfo.markNotApplicable')}
                      </SecondaryButton>
                      <SecondaryButton
                        onClick={() => {
                          updateField(field.id, planKtiReextract())
                          setMessage(t('keyInfo.reextractQueued', { id: field.id }))
                        }}
                      >
                        {t('keyInfo.reextract')}
                      </SecondaryButton>
                      {field.reextractQueued ? (
                        <span className="self-center text-xs text-aura-muted">{t('keyInfo.queued')}</span>
                      ) : null}
                    </div>
                    </UpdateOnly>
                  </div>
                ))}
              </div>
            </Panel>
          ))}
        </div>

        <Panel title={t('keyInfo.evidencePanel')}>
          {selected ? (
            <div className="space-y-3 text-sm">
              <p className="m-0 font-semibold">{selected.label}</p>
              <Field label={t('keyInfo.value')}>
                <TextInput
                  value={selected.value}
                  onChange={(value) =>
                    updateField(selected.id, planKtiValue(value, actor))
                  }
                  placeholder={t('keyInfo.value')}
                />
              </Field>
              <Field label={t('keyInfo.outcome')}>
                <Select
                  value={selected.outcome}
                  onChange={(outcome) =>
                    updateField(selected.id, planKtiOutcome(outcome as KtiOutcome, actor))
                  }
                >
                  <option value="Found">{t('keyInfo.outcomeFound')}</option>
                  <option value="Not found">{t('keyInfo.outcomeMissing')}</option>
                  <option value="Not applicable">{t('keyInfo.outcomeNotApplicable')}</option>
                </Select>
              </Field>
              <div className="rounded-lg border border-aura-border bg-aura-canvas p-3 text-xs">
                <p className="m-0 font-semibold">{t('keyInfo.highlightedClause')}</p>
                <p className="mt-2 m-0">
                  {selected.sourceDocument
                    ? t('keyInfo.sourceCitation', {
                        document: selected.sourceDocument,
                        page: String(selected.sourcePage),
                        clause: String(selected.sourceClause),
                      })
                    : t('keyInfo.noSource')}
                </p>
              </div>
              <div className="rounded-lg border border-aura-border p-3 text-xs">
                <p className="m-0 font-semibold">{t('keyInfo.auditTrail')}</p>
                <p className="mt-2 m-0 text-aura-muted">
                  {selected.extractedBy ?? '—'}
                  {selected.correctedBy ? ` ${t('keyInfo.auditCorrectedBy', { name: selected.correctedBy })}` : ''}
                </p>
              </div>
            </div>
          ) : (
            <p className="m-0 text-sm text-aura-muted">{t('keyInfo.selectField')}</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
