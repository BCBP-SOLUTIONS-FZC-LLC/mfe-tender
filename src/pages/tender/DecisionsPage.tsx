import { useMemo, useState } from 'react'
import {
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  Select,
  TextArea,
  TextInput,
  formatWhen,
} from '../../components/tender/ui'
import { MOCK_DECISIONS } from '../../mocks/tenders'

export default function DecisionsPage() {
  const [rows, setRows] = useState(MOCK_DECISIONS)
  const [stage, setStage] = useState('all')
  const [kind, setKind] = useState('all')
  const [deciderFilter, setDeciderFilter] = useState('all')
  const [decision, setDecision] = useState('')
  const [decider, setDecider] = useState('')
  const [rationale, setRationale] = useState('')
  const [inputs, setInputs] = useState('')
  const [newStage, setNewStage] = useState('Bid/No-Bid')
  const [message, setMessage] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (stage !== 'all' && row.stage !== stage) return false
      if (kind !== 'all' && (row.kind ?? row.decision) !== kind) return false
      if (deciderFilter !== 'all' && row.decider !== deciderFilter) return false
      return true
    })
  }, [rows, stage, kind, deciderFilter])

  const stages = [...new Set(rows.map((r) => r.stage))]
  const kinds = [...new Set(rows.map((r) => r.kind ?? r.decision))]
  const deciders = [...new Set(rows.map((r) => r.decider))]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Decisions"
        subtitle="Timeline of Stage decisions with filters by type, stage, decider and date."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-3 rounded-xl border border-aura-border bg-aura-surface p-3 sm:grid-cols-3">
        <Field label="Decision type">
          <Select value={kind} onChange={setKind}>
            <option value="all">All</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Stage">
          <Select value={stage} onChange={setStage}>
            <option value="all">All</option>
            {stages.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Decider">
          <Select value={deciderFilter} onChange={setDeciderFilter}>
            <option value="all">All</option>
            {deciders.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Panel title="Timeline">
        <ol className="m-0 space-y-4 p-0 list-none">
          {filtered.map((row, index) => (
            <li key={row.id} className="relative pl-6">
              <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-aura-primary" />
              {index < filtered.length - 1 ? (
                <span className="absolute bottom-[-1rem] left-[0.3rem] top-4 w-px bg-aura-border" />
              ) : null}
              <p className="m-0 text-xs text-aura-muted">{formatWhen(row.timestamp)}</p>
              <p className="m-0 mt-1 text-sm font-semibold text-aura-text">{row.decision}</p>
              <p className="m-0 mt-1 text-sm text-aura-muted">
                By: {row.decider}
              </p>
              <p className="m-0 mt-1 text-sm">
                Reason: <span className="text-aura-text">{row.rationale}</span>
              </p>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="Create decision (authorized Tender Admin)">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Stage">
            <TextInput value={newStage} onChange={setNewStage} />
          </Field>
          <Field label="Decision">
            <TextInput value={decision} onChange={setDecision} placeholder="e.g. Bid" />
          </Field>
          <Field label="Decider">
            <TextInput value={decider} onChange={setDecider} />
          </Field>
          <Field label="Inputs">
            <TextInput value={inputs} onChange={setInputs} placeholder="Documents / packs used" />
          </Field>
        </div>
        <div className="mt-3">
          <Field label="Required rationale">
            <TextArea value={rationale} onChange={setRationale} />
          </Field>
        </div>
        <div className="mt-3">
          <PrimaryButton
            onClick={() => {
              if (!decision.trim() || !decider.trim() || !rationale.trim()) {
                setMessage('Decision, decider and rationale are required.')
                return
              }
              setRows((prev) => [
                {
                  id: `dec-${Date.now()}`,
                  stage: newStage,
                  decision: decision.trim(),
                  decider: decider.trim(),
                  rationale: rationale.trim(),
                  inputs: inputs.trim() || '—',
                  timestamp: new Date().toISOString(),
                  kind: 'Manual',
                },
                ...prev,
              ])
              setDecision('')
              setRationale('')
              setMessage('Decision recorded.')
            }}
          >
            Create decision
          </PrimaryButton>
        </div>
      </Panel>
    </div>
  )
}
