import { useOutletContext } from 'react-router-dom'
import { useState } from 'react'
import {
  Badge,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  TextArea,
  TextInput,
} from '../../components/tender/ui'
import { MOCK_RISKS } from '../../mocks/tenders'
import type { TenderDetail } from '../../types/tender'

export default function RiskBidPage() {
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [choice, setChoice] = useState<'' | 'Bid' | 'No-Bid' | 'Reject'>('')
  const [rationale, setRationale] = useState('')
  const [decider, setDecider] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const matrix = (['Commercial', 'Contractual', 'Delivery'] as const).map((category) => {
    const risks = MOCK_RISKS.filter((r) => r.category === category)
    const top = risks.sort((a, b) => {
      const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
      return rank[b.severity] - rank[a.severity]
    })[0]
    return { category, severity: top?.severity ?? 'Low' }
  })

  function submit() {
    if (!choice) {
      setMessage('Recommendation is advisory only — you must explicitly choose Bid, No-Bid or Reject.')
      return
    }
    if (!rationale.trim() || !decider.trim()) {
      setMessage('Rationale and named decider are required.')
      return
    }
    setMessage(`${choice} recorded by ${decider.trim()}.`)
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Risk & Bid / No-Bid"
        subtitle="Advisory recommendation only — never pre-selected."
      />

      {message ? <MessageBanner tone="warning">{message}</MessageBanner> : null}

      <Panel title="Overall Recommendation">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">Advisory Outcome</p>
            <p className="m-0 mt-1 text-2xl font-bold tracking-wide text-aura-primary">
              {tender.advisoryOutcome ?? 'BID'}
            </p>
          </div>
          <div>
            <p className="m-0 text-xs uppercase text-aura-muted">Confidence</p>
            <p className="m-0 mt-1 text-2xl font-semibold">{tender.advisoryConfidence ?? 83}%</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            Important: Recommendation is advisory only
          </div>
        </div>
      </Panel>

      <Panel title="Risk Matrix">
        <div className="grid gap-2 sm:grid-cols-3">
          {matrix.map((row) => (
            <div
              key={row.category}
              className="flex items-center justify-between rounded-lg border border-aura-border px-3 py-3 text-sm"
            >
              <span>{row.category} Risk</span>
              <Badge
                tone={
                  row.severity === 'High' || row.severity === 'Critical'
                    ? 'red'
                    : row.severity === 'Medium'
                      ? 'amber'
                      : 'green'
                }
              >
                {row.severity}
              </Badge>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Evidence Panel · Contributing Factors">
          <ul className="m-0 list-disc space-y-2 pl-5 text-sm">
            {MOCK_RISKS.flatMap((r) => [r.evidence, ...(r.departmentInput ? [r.departmentInput] : [])])
              .slice(0, 5)
              .map((item) => (
                <li key={item}>{item}</li>
              ))}
          </ul>
        </Panel>

        <Panel title="Decision Section">
          <div className="space-y-3">
            {(['Bid', 'No-Bid', 'Reject'] as const).map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="bid-decision"
                  checked={choice === option}
                  onChange={() => setChoice(option)}
                />
                {option}
              </label>
            ))}
            <Field label="Decision Rationale (Required)">
              <TextArea value={rationale} onChange={setRationale} placeholder="Decision rationale…" />
            </Field>
            <Field label="Decider">
              <TextInput value={decider} onChange={setDecider} placeholder="Jane Smith" />
            </Field>
            <PrimaryButton onClick={submit}>Submit Decision</PrimaryButton>
          </div>
        </Panel>
      </div>
    </div>
  )
}
