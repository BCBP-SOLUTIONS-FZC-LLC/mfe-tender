import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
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
import {
  describeMarkers,
  listKtiFields,
  planKtiAcceptSuggestion,
  planKtiNotApplicable,
  planKtiOutcome,
  planKtiReextract,
  planKtiSuggestions,
  planKtiValue,
} from '../../../application/use-cases/tender'
import type { DegradationMarker } from '../../../domain/entities/llm'
import type { KtiField, KtiGroup, KtiOutcome } from '../../../domain/entities/tender'
import { QualityNotice, SourceList, TierBadge } from '../../components/llm'
import { llmFailure } from '../../features/tender/llm-errors'
import { UpdateOnly, useAiDrafting } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { newIdempotencyKey, useActorName } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useLlm, useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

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
  const llm = useLlm()
  const { recordAction } = useTenderTelemetry()
  const { tenderId } = useParams()
  useRouteTemplate('/t/:slug/tenders/:tenderId/key-information')
  const t = useT(APP_ID)
  const [fields, setFields] = useEditableList('key-information', () => listKtiFields(tenderRepository))
  const [groupFilter, setGroupFilter] = useState<'all' | KtiGroup>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const actor = useActorName()
  const ai = useAiDrafting()
  const [extracting, setExtracting] = useState(false)
  const [markers, setMarkers] = useState<DegradationMarker[]>([])
  // One Idempotency-Key per intent: a retry after a failure reuses it, a new click after success starts a new one.
  const intent = useRef<string | null>(null)
  // R-4 can take up to 100 s: Cancel, or leaving the page, aborts the request. The key is kept, so asking again resumes it.
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  /** Stops waiting now, whether or not the request ends at once; an answer that comes later is ignored. */
  function cancelReExtract() {
    running.current?.abort()
    running.current = null
    setExtracting(false)
    setMessage(t('keyInfo.reextractCancelled'))
  }

  /** R-4: new values arrive as suggestions beside the current ones; nothing is accepted for the person. */
  async function reExtract() {
    if (extracting || !tenderId) return
    intent.current ??= newIdempotencyKey()
    const controller = new AbortController()
    running.current = controller
    setExtracting(true)
    setMarkers([])
    try {
      const result = await llm.reExtract({ tenderId, schemaRef: 'key-tender-information', idempotencyKey: intent.current }, controller.signal)
      if (controller.signal.aborted) return
      intent.current = null
      setFields((prev) => planKtiSuggestions(prev, result))
      setMarkers(result.reduced ? result.markers : [])
      recordAction('kti_reextract', 'success')
      setMessage(t('keyInfo.suggestionsReady'))
    } catch (error) {
      if (controller.signal.aborted) return

      recordAction('kti_reextract', 'failure')
      setMessage(llmFailure(error, t).text)
    } finally {
      if (running.current === controller) {
        running.current = null
        setExtracting(false)
      }
    }
  }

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
          <div className="flex flex-wrap items-end gap-3">
            {/* update:tender and use:ai-drafting (useAiDrafting); a read-only workspace shows it disabled, with the reason. */}
            {ai.allowed ? (
              <SecondaryButton disabled={extracting || ai.readOnly} title={ai.readOnly ? t('llm.readOnly') : undefined} onClick={() => void reExtract()}>
                {extracting ? t('keyInfo.reextracting') : t('keyInfo.reextractAll')}
              </SecondaryButton>
            ) : null}
            {ai.allowed && extracting ? <SecondaryButton onClick={cancelReExtract}>{t('keyInfo.reextractCancel')}</SecondaryButton> : null}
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
          </div>
        }
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}
      {markers.length ? <QualityNotice {...describeMarkers(markers)} /> : null}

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
                    data-field={field.id}
                    className={`w-full rounded-lg border p-3 text-start transition-colors ${
                      selectedId === field.id
                        ? 'border-aura-primary bg-aura-primary-soft/30'
                        : 'border-aura-border hover:bg-aura-hover'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        {/* A card holds buttons of its own (Edit, Accept, …), so it is not itself a button: the label selects it. */}
                        <button
                          type="button"
                          aria-pressed={selectedId === field.id}
                          onClick={() => setSelectedId(field.id)}
                          className="m-0 cursor-pointer border-0 bg-transparent p-0 text-start text-sm font-semibold text-aura-text"
                        >
                          {field.label}
                        </button>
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
                      {field.outcome === 'Found' && field.evidenceTier ? <TierBadge tier={field.evidenceTier} /> : null}
                    </div>
                    {extracting ? <p className="mt-1 text-xs text-aura-muted">{t('keyInfo.reextracting')}</p> : null}
                    {field.suggestion ? (
                      <div className="mt-2 rounded-lg border border-aura-border bg-aura-canvas p-2 text-sm">
                        <p className="m-0">
                          {t('keyInfo.suggested')} <strong>{field.suggestion.value}</strong> <TierBadge tier={field.suggestion.evidenceTier} />
                        </p>
                        <UpdateOnly>
                          <div className="mt-2 flex gap-2">
                            <SecondaryButton
                              onClick={() => {
                                const patch = planKtiAcceptSuggestion(field, actor)
                                if (!patch) return
                                updateField(field.id, patch)
                                recordAction('kti_accept_suggestion', 'success')
                                setMessage(t('keyInfo.suggestionAccepted', { label: field.label }))
                              }}
                            >
                              {t('keyInfo.acceptSuggestion')}
                            </SecondaryButton>
                            <SecondaryButton onClick={() => updateField(field.id, { suggestion: undefined })}>{t('keyInfo.dismissSuggestion')}</SecondaryButton>
                          </div>
                        </UpdateOnly>
                      </div>
                    ) : null}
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
              {selected.sourceDocument ? (
                <SourceList
                  sources={[{ document: selected.sourceDocument, version: selected.sourceVersion, page: selected.sourcePage, clause: selected.sourceClause, excerpt: selected.excerpt }]}
                />
              ) : null}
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
