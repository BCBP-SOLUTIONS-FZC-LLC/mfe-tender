import { useState } from 'react'
import {
  Badge,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  TextArea,
} from '../../components/tender/ui'
import { MOCK_DELIVERABLES } from '../../mocks/tenders'

export default function DeliverablesPage() {
  const [items, setItems] = useState(MOCK_DELIVERABLES)
  const [abandonId, setAbandonId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Deliverables"
        subtitle="Hierarchical preparation → review → approval with evidence quality."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <Panel title="Hierarchical View">
        <ul className="m-0 space-y-3 p-0 list-none text-sm">
          {items.map((item) => (
            <li key={`tree-${item.id}`}>
              <p className="m-0 font-semibold text-aura-text">{item.name}</p>
              <ul className="mt-1 m-0 list-none space-y-0.5 border-l border-aura-border pl-4 text-aura-muted">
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
            <p className="m-0 text-xs uppercase tracking-wide text-aura-muted">Progress</p>
            <div className="mt-1">
              <ProgressBar value={item.progress} />
              <p className="mt-1 text-sm font-medium">{item.progress}%</p>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">Sections</dt>
                <dd className="m-0 font-medium">
                  {item.sectionComplete} / {item.sectionCount} Complete
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">Evidence Quality</dt>
                <dd className="m-0 font-medium">{item.evidenceQuality}%</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">Comments</dt>
                <dd className="m-0 font-medium">{item.comments}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-aura-muted">Corrections Owed</dt>
                <dd className="m-0 font-medium">{item.owedCorrections}</dd>
              </div>
            </dl>
            <p className="mt-3 m-0 text-xs text-aura-muted">
              Dependencies: {item.dependencies.join(', ') || 'None'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton
                onClick={() =>
                  setMessage(
                    `Open Sections for “${item.name}” in Drafting app (C9–C11) — mock deep link.`,
                  )
                }
              >
                Open Sections
              </SecondaryButton>
              {item.canGenerate ? (
                <SecondaryButton
                  onClick={() => setMessage(`Automated generation requested for “${item.name}”.`)}
                >
                  Request generation
                </SecondaryButton>
              ) : null}
              <SecondaryButton onClick={() => setAbandonId(item.id)}>Abandon</SecondaryButton>
            </div>
          </Panel>
        ))}
      </div>

      {abandonId ? (
        <Panel title="Abandon deliverable (Tender Admin)">
          <p className="m-0 mb-2 text-sm text-aura-muted">
            Required reason for abandoning {items.find((i) => i.id === abandonId)?.name}.
          </p>
          <TextArea value={reason} onChange={setReason} placeholder="Reason…" />
          <div className="mt-3 flex gap-2">
            <PrimaryButton
              onClick={() => {
                if (!reason.trim()) {
                  setMessage('Abandon requires a reason.')
                  return
                }
                setItems((prev) => prev.filter((i) => i.id !== abandonId))
                setMessage(`Deliverable ${abandonId} abandoned: ${reason.trim()}`)
                setAbandonId(null)
                setReason('')
              }}
            >
              Confirm abandon
            </PrimaryButton>
            <SecondaryButton
              onClick={() => {
                setAbandonId(null)
                setReason('')
              }}
            >
              Cancel
            </SecondaryButton>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}
