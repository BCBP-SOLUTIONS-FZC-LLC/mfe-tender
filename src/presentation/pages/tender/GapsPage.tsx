import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  DataTable,
  EmptyState,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  Select,
  TextArea,
} from '../../components/ui'
import { listGaps, planGapResolution } from '../../../application/use-cases/tender'
import type { GapResolution } from '../../../domain/entities/tender'
import { GapReportList } from '../../components/llm'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { card, tr } from '../../components/styles'

const OUTCOMES: GapResolution[] = [
  'Re-extract',
  'Provide information',
  'Await external input',
  'Not in scope',
  'Accept assumption',
]

export default function GapsPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/gaps')
  const t = useT(APP_ID)
  const [gaps, setGaps] = useEditableList('gaps', () => listGaps(tenderRepository))
  const [selectedId, setSelectedId] = useState('')
  const [picked, setPicked] = useState(false)
  if (!picked && gaps.length > 0) {
    setPicked(true)
    setSelectedId(gaps[0]?.id ?? '')
  }
  const [outcome, setOutcome] = useState<GapResolution>(OUTCOMES[0]!)
  const [note, setNote] = useDraft('gap.note', '')
  const [message, setMessage] = useState<string | null>(null)
  const selected = gaps.find((g) => g.id === selectedId)

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('gaps.title')}
        subtitle={t('gaps.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className={`${card} p-2`}>
          {gaps.length === 0 ? (
            <EmptyState message={t('gaps.emptyMessage')} title={t('gaps.emptyTitle')} />
          ) : (
            <DataTable
              headers={[
                t('gaps.colId'),
                t('gaps.colType'),
                t('gaps.colLocation'),
                t('gaps.colSeverity'),
                t('gaps.colStatus'),
              ]}
            >
              {gaps.map((gap) => (
                <tr
                  key={gap.id}
                  className={`cursor-pointer ${tr} ${
                    gap.id === selectedId ? 'bg-aura-primary-soft/40' : ''
                  }`}
                  onClick={() => setSelectedId(gap.id)}
                >
                  <td className="px-2 py-3 font-mono text-xs font-semibold">{gap.id}</td>
                  <td className="px-2 py-3">{gap.type}</td>
                  <td className="px-2 py-3 text-xs">{gap.location}</td>
                  <td className="px-2 py-3">
                    <Badge
                      tone={gap.severity === 'High' ? 'red' : gap.severity === 'Med' ? 'amber' : 'neutral'}
                    >
                      {gap.severity}
                    </Badge>
                  </td>
                  <td className="px-2 py-3">
                    <Badge
                      tone={
                        gap.status === 'Resolved'
                          ? 'green'
                          : gap.status === 'In progress'
                            ? 'amber'
                            : 'neutral'
                      }
                    >
                      {gap.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </div>

        <div className="space-y-4">
          <Panel title={t('gaps.sideDrawer')}>
            {selected ? (
              <dl className="m-0 space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-aura-muted">{t('gaps.summary')}</dt>
                  <dd className="m-0 mt-0.5 font-medium">{selected.summary}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">{t('gaps.detectionMethod')}</dt>
                  <dd className="m-0 mt-0.5">{selected.detectionMethod}</dd>
                </div>
                {selected.foundBy ? (
                  <div>
                    <dt className="text-xs text-aura-muted">
                      {selected.foundBy === 'ai_precheck' ? t('llm.foundByPrecheck') : t('llm.foundByGeneration')}
                    </dt>
                    <dd className="m-0 mt-1">
                      {selected.gapReport ? <GapReportList report={selected.gapReport} /> : null}
                      <Link className="mt-2 inline-block text-sm font-medium text-[color:var(--aura-primary-ink)] underline" to="../documents">
                        {t('llm.gapUpload')}
                      </Link>
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs text-aura-muted">{t('gaps.relatedField')}</dt>
                  <dd className="m-0 mt-0.5">{selected.linkedField ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">{t('gaps.linkedClarification')}</dt>
                  <dd className="m-0 mt-0.5">{selected.linkedClarification ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">{t('gaps.evidenceHistory')}</dt>
                  <dd className="m-0 mt-0.5">
                    <ul className="m-0 list-disc ps-4 text-xs text-aura-muted">
                      {(selected.evidenceHistory ?? [t('gaps.noHistory')]).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="m-0 text-sm text-aura-muted">{t('gaps.selectGap')}</p>
            )}
          </Panel>

          <Panel title={t('gaps.resolutionActions')}>
            <Field label={t('gaps.resolutionOutcome')}>
              <Select value={outcome} onChange={(v) => setOutcome(v as GapResolution)}>
                {OUTCOMES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="mt-3">
              <Field label={t('gaps.sourceNote')}>
                <TextArea value={note} onChange={setNote} placeholder={t('gaps.notePlaceholder')} />
              </Field>
            </div>
            <UpdateOnly>
            <div className="mt-3">
              <PrimaryButton
                onClick={() => {
                  if (!selectedId) return
                  const resolution = planGapResolution(outcome, note)
                  if (!resolution.ok) {
                    recordAction('gap_resolve', 'failure')
                    setMessage(t('gaps.noteRequired'))
                    return
                  }
                  recordAction('gap_resolve', 'success')
                  setGaps((prev) =>
                    prev.map((g) =>
                      g.id === selectedId
                        ? {
                            ...g,
                            status: resolution.status,
                            resolutionOutcome: resolution.resolutionOutcome,
                            resolutionNote: resolution.resolutionNote,
                          }
                        : g,
                    ),
                  )
                  setMessage(
                    resolution.note
                      ? t('gaps.resolvedWithNote', { id: selectedId, outcome, note: resolution.note })
                      : t('gaps.resolved', { id: selectedId, outcome }),
                  )
                }}
              >
                {t('gaps.applyResolution')}
              </PrimaryButton>
            </div>
            </UpdateOnly>
            <p className="mt-3 text-xs text-aura-muted">{t('gaps.neverBlock')}</p>
          </Panel>
        </div>
      </div>
    </div>
  )
}
