import { useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  DataTable,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  SecondaryButton,
  TextArea,
  TextInput,
  formatDate,
} from '../../components/ui'
import {
  listClarifications,
  planClarification,
  planClarificationAcceptance,
  planClarificationFollowUp,
  planClarificationResponse,
} from '../../../application/use-cases/tender'
import { todayCalendarDate } from '../../../shared/utilities/dates'
import type { ClarificationItem } from '../../../domain/entities/tender'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import { newId } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function ClarificationsPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/clarifications')
  const t = useT(APP_ID)
  const [rows, setRows] = useEditableList('clarifications', () => listClarifications(tenderRepository))
  const [question, setQuestion] = useDraft('clarification.question', '')
  const [department, setDepartment] = useState('Commercial Team')
  const [responseText, setResponseText] = useDraft('clarification.response', '')
  const [selectedId, setSelectedId] = useState('')
  const [picked, setPicked] = useState(false)
  if (!picked && rows.length > 0) {
    setPicked(true)
    setSelectedId((rows[1] ?? rows[0])?.id ?? '')
  }
  const [message, setMessage] = useState<string | null>(null)
  const selected = rows.find((r) => r.id === selectedId)

  function update(id: string, patch: Partial<ClarificationItem>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function statusLabel(value: ClarificationItem['responseStatus']): string {
    switch (value) {
      case 'Draft':
        return t('clarifications.statusDraft')
      case 'Issued':
        return t('clarifications.statusIssued')
      case 'Sent':
        return t('clarifications.statusSent')
      case 'Pending':
        return t('clarifications.statusPending')
      case 'Responded':
        return t('clarifications.statusResponded')
      case 'Answered':
        return t('clarifications.statusAnswered')
      case 'Accepted':
        return t('clarifications.statusAccepted')
      default:
        return t('clarifications.statusFollowUp')
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('clarifications.title')}
        subtitle={t('clarifications.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="rounded-xl border border-aura-border bg-aura-surface p-2">
        <DataTable
          headers={[
            t('clarifications.colQuestion'),
            t('clarifications.colRound'),
            t('clarifications.colStatus'),
            '',
          ]}
        >
          {rows.map((row) => (
            <tr
              key={row.id}
              className={`border-b border-aura-border/70 last:border-0 ${
                row.id === selectedId ? 'bg-aura-primary-soft/40' : ''
              }`}
            >
              <td className="px-2 py-3 text-sm">{row.question}</td>
              <td className="px-2 py-3">{row.round}</td>
              <td className="px-2 py-3">
                <Badge
                  tone={
                    row.responseStatus === 'Responded' || row.responseStatus === 'Accepted'
                      ? 'green'
                      : row.responseStatus === 'Pending' || row.responseStatus === 'Sent'
                        ? 'amber'
                        : 'neutral'
                  }
                >
                  {statusLabel(row.responseStatus)}
                </Badge>
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setSelectedId(row.id)}>{t('clarifications.select')}</SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('clarifications.raisePanel')}>
          <Field label={t('clarifications.department')}>
            <TextInput value={department} onChange={setDepartment} />
          </Field>
          <div className="mt-3">
            <Field label={t('clarifications.question')}>
              <TextArea value={question} onChange={setQuestion} />
            </Field>
          </div>
          <UpdateOnly>
          <div className="mt-3">
            <PrimaryButton
              onClick={() => {
                const id = newId('clr')
                const draft = planClarification({ question, department, id, today: todayCalendarDate() })
                if (!draft.ok) {
                  recordAction('clarification_draft', 'failure')
                  setMessage(t('clarifications.questionRequired'))
                  return
                }
                recordAction('clarification_draft', 'success')
                setRows((prev) => [draft.item, ...prev])
                setQuestion('')
                setMessage(t('clarifications.drafted', { id }))
              }}
            >
              {t('clarifications.raise')}
            </PrimaryButton>
          </div>
          </UpdateOnly>
        </Panel>

        <Panel title={t('clarifications.detailPanel')}>
          {selected ? (
            <dl className="m-0 space-y-2 text-sm">
              <div>
                <dt className="text-xs text-aura-muted">{t('clarifications.raisedBy')}</dt>
                <dd className="m-0 mt-0.5 font-medium">{selected.raisingDepartment}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">{t('clarifications.issued')}</dt>
                <dd className="m-0 mt-0.5">{formatDate(selected.issuedDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">{t('clarifications.clientResponse')}</dt>
                <dd className="m-0 mt-0.5">{selected.clientResponse ?? t('clarifications.pending')}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">{t('clarifications.linkedGap')}</dt>
                <dd className="m-0 mt-0.5">{selected.linkedGap ?? '—'}</dd>
              </div>
            </dl>
          ) : (
            <p className="m-0 text-sm text-aura-muted">{t('clarifications.selectPrompt')}</p>
          )}
          <UpdateOnly>
          <div className="mt-4">
            <Field label={t('clarifications.clientResponseLabel')}>
              <TextArea value={responseText} onChange={setResponseText} />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton
              onClick={() => {
                const recorded = selected ? planClarificationResponse(responseText) : undefined
                if (!selected || !recorded?.ok) {
                  recordAction('clarification_respond', 'failure')
                  setMessage(t('clarifications.responseRequired'))
                  return
                }
                recordAction('clarification_respond', 'success')
                update(selected.id, recorded.patch)
                setResponseText('')
                setMessage(t('clarifications.responseRecorded', { id: selected.id }))
              }}
            >
              {t('clarifications.recordResponse')}
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                if (!selected) return
                const accepted = planClarificationAcceptance(selected)
                if (!accepted.ok) {
                  recordAction('clarification_accept', 'failure')
                  setMessage(t('clarifications.acceptNeedsResponse'))
                  return
                }
                recordAction('clarification_accept', 'success')
                update(selected.id, accepted.patch)
                setMessage(t('clarifications.accepted', { id: selected.id }))
              }}
            >
              {t('clarifications.accept')}
            </SecondaryButton>
            <SecondaryButton
              onClick={() => {
                if (!selected) return
                const id = newId('clr')
                const { followUp, sourcePatch } = planClarificationFollowUp(selected, {
                  id,
                  question: t('clarifications.followUpQuestion', { question: selected.question }),
                  today: todayCalendarDate(),
                })
                recordAction('clarification_follow_up', 'success')
                setRows((prev) => [followUp, ...prev.map((r) => (r.id === selected.id ? { ...r, ...sourcePatch } : r))])
                setMessage(t('clarifications.followUpOpened', { round: followUp.round, id }))
              }}
            >
              {t('clarifications.followUpRound')}
            </SecondaryButton>
          </div>
          </UpdateOnly>
        </Panel>
      </div>
    </div>
  )
}
