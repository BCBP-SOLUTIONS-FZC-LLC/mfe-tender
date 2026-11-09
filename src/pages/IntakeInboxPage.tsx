import { useState } from 'react'
import {
  Badge,
  Field,
  MessageBanner,
  PageHeader,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Select,
  TextArea,
  formatWhen,
} from '../components/tender/ui'
import { MOCK_INTAKE } from '../mocks/tenders'
import type { IntakeItem } from '../types/tender'

export default function IntakeInboxPage() {
  const [items, setItems] = useState(MOCK_INTAKE)
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? '')
  const selected = items.find((i) => i.id === selectedId) ?? null
  const [classification, setClassification] = useState(selected?.proposedClassification ?? '')
  const [regime, setRegime] = useState(selected?.proposedRegime ?? '')
  const [rejectReason, setRejectReason] = useState('')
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
    setItems((prev) =>
      prev.map((i) =>
        i.id === selected.id
          ? { ...i, status: 'Accepted', proposedClassification: classification, proposedRegime: regime }
          : i,
      ),
    )
    setMessage(`Accepted ${selected.packageLabel} as ${classification} / ${regime}.`)
  }

  function reject() {
    if (!selected) return
    if (!rejectReason.trim()) {
      setMessage('Rejection requires a mandatory reason.')
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.id === selected.id ? { ...i, status: 'Rejected' } : i)),
    )
    setMessage(`Rejected ${selected.packageLabel}: ${rejectReason.trim()}`)
  }

  return (
    <div>
      <PageHeader
        title="Tenders"
        section="Intake inbox"
        subtitle="Tender Admin review of received enquiry packages."
        actions={<Badge tone="amber">Pending Review ({pendingCount})</Badge>}
      />

      {message ? (
        <div className="mb-4">
          <MessageBanner tone="warning">{message}</MessageBanner>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectItem(item)}
              className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-left transition-colors ${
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
                  {item.status}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-aura-muted">
                Received: {formatWhen(item.receivedAt)} · Source: {item.source}
              </p>
            </button>
          ))}
        </div>

        {selected ? (
          <div className="space-y-4 rounded-xl border border-aura-border bg-aura-surface p-4 shadow-sm">
            <div>
              <h2 className="m-0 text-base font-semibold text-aura-text">{selected.packageLabel}</h2>
              <p className="mt-1 text-sm text-aura-muted">
                Received: {formatWhen(selected.receivedAt)}
              </p>
              <p className="mt-0.5 text-sm text-aura-muted">
                Source: <span className="capitalize">{selected.source}</span>
              </p>
            </div>

            <section className="rounded-lg border border-aura-border p-3">
              <h3 className="m-0 text-sm font-semibold">AI Classification</h3>
              <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-aura-muted">Tender Type</dt>
                  <dd className="m-0 mt-0.5 font-medium">{classification}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Regime</dt>
                  <dd className="m-0 mt-0.5 font-medium">{regime}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Confidence</dt>
                  <dd className="m-0 mt-0.5 font-medium">{selected.confidence}%</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-lg border border-aura-border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 text-sm font-semibold">Completeness</h3>
                <span className="text-sm font-semibold">{selected.completenessPercent}%</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={selected.completenessPercent} />
              </div>
              <h3 className="mb-0 mt-4 text-sm font-semibold">Extraction Progress</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {selected.extractionSteps.map((step) => (
                  <Badge
                    key={step.label}
                    tone={step.done ? 'green' : step.inProgress ? 'amber' : 'neutral'}
                  >
                    {step.label} {step.done ? '✓' : step.inProgress ? 'In Progress' : ''}
                  </Badge>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-aura-border p-3 text-sm">
              <p className="m-0 font-semibold">
                Uploaded Documents ({selected.documents.length})
              </p>
              <p className="mt-1 text-xs text-aura-muted">{selected.documents.slice(0, 6).join(', ')}
                {selected.documents.length > 6 ? '…' : ''}
              </p>
              <p className="mt-3 m-0 font-semibold">Claimed Roles</p>
              <p className="mt-1 text-aura-muted">{selected.claimedRoles.join(' • ')}</p>
            </section>

            {editing ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tender Type">
                  <Select value={classification} onChange={setClassification}>
                    <option>Open Procurement</option>
                    <option>Framework call-off</option>
                    <option>Consultancy</option>
                    <option>Design & build</option>
                    <option>Supply only</option>
                  </Select>
                </Field>
                <Field label="Regime">
                  <Select value={regime} onChange={setRegime}>
                    <option>Public Sector Procurement</option>
                    <option>Utilities</option>
                    <option>Private</option>
                    <option>Defence</option>
                  </Select>
                </Field>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setEditing((v) => !v)}>
                {editing ? 'Done editing' : 'Edit Classification'}
              </SecondaryButton>
              <PrimaryButton onClick={accept}>Accept</PrimaryButton>
              <SecondaryButton onClick={reject}>Reject</SecondaryButton>
            </div>

            <Field label="Rejection reason (mandatory for Reject)">
              <TextArea
                value={rejectReason}
                onChange={setRejectReason}
                placeholder="Explain why this enquiry is rejected…"
              />
            </Field>
          </div>
        ) : (
          <p className="text-sm text-aura-muted">Select an enquiry package.</p>
        )}
      </div>
    </div>
  )
}
