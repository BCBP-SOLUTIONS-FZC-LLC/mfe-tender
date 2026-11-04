import { useState } from 'react'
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
} from '../../components/tender/ui'
import { MOCK_CLARIFICATIONS } from '../../mocks/tenders'
import type { ClarificationItem } from '../../types/tender'

export default function ClarificationsPage() {
  const [rows, setRows] = useState(MOCK_CLARIFICATIONS)
  const [question, setQuestion] = useState('')
  const [department, setDepartment] = useState('Commercial Team')
  const [responseText, setResponseText] = useState('')
  const [selectedId, setSelectedId] = useState(rows[1]?.id ?? '')
  const [message, setMessage] = useState<string | null>(null)
  const selected = rows.find((r) => r.id === selectedId)

  function update(id: string, patch: Partial<ClarificationItem>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Clarification Register"
        subtitle="Raise questions, record responses, accept or open a follow-up round."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="rounded-xl border border-aura-border bg-aura-surface p-2">
        <DataTable headers={['Question', 'Round', 'Status', '']}>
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
                <SecondaryButton onClick={() => setSelectedId(row.id)}>Select</SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Raise question">
          <Field label="Department">
            <TextInput value={department} onChange={setDepartment} />
          </Field>
          <div className="mt-3">
            <Field label="Question">
              <TextArea value={question} onChange={setQuestion} />
            </Field>
          </div>
          <div className="mt-3">
            <PrimaryButton
              onClick={() => {
                if (!question.trim()) {
                  setMessage('Question text is required.')
                  return
                }
                const id = `clr-${Date.now()}`
                setRows((prev) => [
                  {
                    id,
                    question: question.trim(),
                    raisingDepartment: department,
                    round: 1,
                    issuedDate: new Date().toISOString().slice(0, 10),
                    responseStatus: 'Draft',
                  },
                  ...prev,
                ])
                setQuestion('')
                setMessage(`Clarification ${id} drafted.`)
              }}
            >
              Raise
            </PrimaryButton>
          </div>
        </Panel>

        <Panel title="Detail View">
          {selected ? (
            <dl className="m-0 space-y-2 text-sm">
              <div>
                <dt className="text-xs text-aura-muted">Raised By</dt>
                <dd className="m-0 mt-0.5 font-medium">{selected.raisingDepartment}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">Issued</dt>
                <dd className="m-0 mt-0.5">{selected.issuedDate}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">Client Response</dt>
                <dd className="m-0 mt-0.5">{selected.clientResponse ?? 'Pending'}</dd>
              </div>
              <div>
                <dt className="text-xs text-aura-muted">Linked Gap</dt>
                <dd className="m-0 mt-0.5">{selected.linkedGap ?? '—'}</dd>
              </div>
            </dl>
          ) : (
            <p className="m-0 text-sm text-aura-muted">Select a clarification.</p>
          )}
          <div className="mt-4">
            <Field label="Client response">
              <TextArea value={responseText} onChange={setResponseText} />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <PrimaryButton
              onClick={() => {
                if (!selectedId || !responseText.trim()) {
                  setMessage('Select a row and enter the client response.')
                  return
                }
                update(selectedId, {
                  clientResponse: responseText.trim(),
                  responseStatus: 'Responded',
                })
                setMessage(`Response recorded on ${selectedId}.`)
              }}
            >
              Record response
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                if (!selectedId) return
                update(selectedId, { responseStatus: 'Accepted' })
                setMessage(`Accepted ${selectedId}.`)
              }}
            >
              Accept
            </SecondaryButton>
            <SecondaryButton
              onClick={() => {
                const source = rows.find((r) => r.id === selectedId)
                if (!source) return
                const id = `clr-${Date.now()}`
                setRows((prev) => [
                  {
                    id,
                    question: `Follow-up: ${source.question}`,
                    raisingDepartment: source.raisingDepartment,
                    round: source.round + 1,
                    issuedDate: new Date().toISOString().slice(0, 10),
                    responseStatus: 'Draft',
                    linkedGap: source.linkedGap,
                  },
                  ...prev,
                ])
                update(selectedId, { responseStatus: 'Follow-up' })
                setMessage(`Opened follow-up round ${source.round + 1} as ${id}.`)
              }}
            >
              Follow-up round
            </SecondaryButton>
          </div>
        </Panel>
      </div>
    </div>
  )
}
