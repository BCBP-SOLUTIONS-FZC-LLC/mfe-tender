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
} from '../../../components/tender/ui'
import { tenderRepository } from '../../../app/composition'
import { listClarifications, planClarification } from '../../../application/tender'
import type { ClarificationItem } from '../../../types/tender'
import { UpdateOnly } from '../../../hooks/useTenderAccess'
import { useEditableList } from '../../../hooks/useTenderData'
import { useDraft } from '../../../hooks/useDraft'
import { newId } from '../../../hooks/useActor'
import { recordAction } from '../../../metrics'
import { APP_ID } from '../../../i18n'

export default function ClarificationsPage() {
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
                  {row.responseStatus}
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
                const draft = planClarification(question)
                if (!draft.ok) {
                  recordAction('clarification_draft', 'failure')
                  setMessage(t('clarifications.questionRequired'))
                  return
                }
                recordAction('clarification_draft', 'success')
                const id = newId('clr')
                setRows((prev) => [
                  {
                    id,
                    question: draft.question,
                    raisingDepartment: department,
                    round: 1,
                    issuedDate: new Date().toISOString().slice(0, 10),
                    responseStatus: 'Draft',
                  },
                  ...prev,
                ])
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
                <dd className="m-0 mt-0.5">{selected.issuedDate}</dd>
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
          <div className="mt-4">
            <Field label={t('clarifications.clientResponseLabel')}>
              <TextArea value={responseText} onChange={setResponseText} />
            </Field>
          </div>
          <UpdateOnly>
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton
              onClick={() => {
                if (!selectedId || !responseText.trim()) {
                  setMessage(t('clarifications.responseRequired'))
                  return
                }
                update(selectedId, {
                  clientResponse: responseText.trim(),
                  responseStatus: 'Responded',
                })
                setMessage(t('clarifications.responseRecorded', { id: selectedId }))
              }}
            >
              {t('clarifications.recordResponse')}
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                if (!selectedId) return
                update(selectedId, { responseStatus: 'Accepted' })
                setMessage(t('clarifications.accepted', { id: selectedId }))
              }}
            >
              {t('clarifications.accept')}
            </SecondaryButton>
            <SecondaryButton
              onClick={() => {
                const source = rows.find((r) => r.id === selectedId)
                if (!source) return
                const id = newId('clr')
                setRows((prev) => [
                  {
                    id,
                    question: t('clarifications.followUpQuestion', { question: source.question }),
                    raisingDepartment: source.raisingDepartment,
                    round: source.round + 1,
                    issuedDate: new Date().toISOString().slice(0, 10),
                    responseStatus: 'Draft',
                    linkedGap: source.linkedGap,
                  },
                  ...prev,
                ])
                update(selectedId, { responseStatus: 'Follow-up' })
                setMessage(t('clarifications.followUpOpened', { round: source.round + 1, id }))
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
