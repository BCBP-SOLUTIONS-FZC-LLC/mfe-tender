import { useState } from 'react'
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
} from '../../components/tender/ui'
import { MOCK_GAPS } from '../../mocks/tenders'
import type { GapResolution } from '../../types/tender'

const OUTCOMES: GapResolution[] = [
  'Re-extract',
  'Provide information',
  'Await external input',
  'Not in scope',
  'Accept assumption',
]

export default function GapsPage() {
  const [gaps, setGaps] = useState(MOCK_GAPS)
  const [selectedId, setSelectedId] = useState(gaps[0]?.id ?? '')
  const [outcome, setOutcome] = useState<GapResolution>(OUTCOMES[0]!)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const selected = gaps.find((g) => g.id === selectedId)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Gaps"
        subtitle="Gap register with severity, side drawer detail and five resolution outcomes."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-xl border border-aura-border bg-aura-surface p-2">
          {gaps.length === 0 ? (
            <EmptyState message="No gaps detected for this tender." title="No gaps" />
          ) : (
            <DataTable headers={['Gap ID', 'Type', 'Location', 'Severity', 'Status']}>
              {gaps.map((gap) => (
                <tr
                  key={gap.id}
                  className={`cursor-pointer border-b border-aura-border/70 last:border-0 ${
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
          <Panel title="Side Drawer">
            {selected ? (
              <dl className="m-0 space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-aura-muted">Summary</dt>
                  <dd className="m-0 mt-0.5 font-medium">{selected.summary}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Detection Method</dt>
                  <dd className="m-0 mt-0.5">{selected.detectionMethod}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Related KTI field</dt>
                  <dd className="m-0 mt-0.5">{selected.linkedField ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Linked clarification</dt>
                  <dd className="m-0 mt-0.5">{selected.linkedClarification ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-aura-muted">Evidence history</dt>
                  <dd className="m-0 mt-0.5">
                    <ul className="m-0 list-disc pl-4 text-xs text-aura-muted">
                      {(selected.evidenceHistory ?? ['No history yet']).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="m-0 text-sm text-aura-muted">Select a gap.</p>
            )}
          </Panel>

          <Panel title="Resolution Actions">
            <Field label="Resolution outcome">
              <Select value={outcome} onChange={(v) => setOutcome(v as GapResolution)}>
                {OUTCOMES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="mt-3">
              <Field label="Source note / assumption">
                <TextArea value={note} onChange={setNote} placeholder="Required detail for outcome…" />
              </Field>
            </div>
            <div className="mt-3">
              <PrimaryButton
                onClick={() => {
                  if (!selectedId) return
                  if (
                    (outcome === 'Provide information' || outcome === 'Accept assumption') &&
                    !note.trim()
                  ) {
                    setMessage('This outcome requires a source note or assumption.')
                    return
                  }
                  setGaps((prev) =>
                    prev.map((g) =>
                      g.id === selectedId
                        ? {
                            ...g,
                            status:
                              outcome === 'Await external input' ? 'In progress' : 'Resolved',
                            resolutionOutcome: outcome,
                            resolutionNote: note.trim() || undefined,
                          }
                        : g,
                    ),
                  )
                  setMessage(`${selectedId}: ${outcome}${note.trim() ? ` — ${note.trim()}` : ''}`)
                }}
              >
                Apply resolution
              </PrimaryButton>
            </div>
            <p className="mt-3 text-xs text-aura-muted">Gaps never block work.</p>
          </Panel>
        </div>
      </div>
    </div>
  )
}
