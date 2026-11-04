import { useMemo, useState } from 'react'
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
} from '../../components/tender/ui'
import { MOCK_KTI_FIELDS } from '../../mocks/tenders'
import type { KtiField, KtiGroup, KtiOutcome } from '../../types/tender'

const GROUPS: KtiGroup[] = [
  'Submission mechanics',
  'Commercial terms',
  'Risk / liability',
  'Legal / jurisdictional',
  'Delivery obligations',
  'Correspondence',
]

export default function KeyInformationPage() {
  const [fields, setFields] = useState(MOCK_KTI_FIELDS)
  const [groupFilter, setGroupFilter] = useState<'all' | KtiGroup>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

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
        title="Key Tender Information"
        subtitle={`${fields.length} fields (~70) across six groups with evidence, audit and re-extraction.`}
        actions={
          <Field label="Group">
            <Select value={groupFilter} onChange={(v) => setGroupFilter(v as 'all' | KtiGroup)}>
              <option value="all">All groups</option>
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
        }
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Found" value={found} tone="success" />
        <MetricTile label="Missing" value={missing} tone="warning" />
        <MetricTile label="Not Applicable" value={na} />
        <MetricTile label="Accuracy Score" value={`${accuracy}%`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          {grouped.map(([group, list]) => (
            <Panel key={group} title={`${group} (${list.length})`}>
              <div className="space-y-3">
                {list.map((field) => (
                  <div
                    key={field.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(field.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(field.id)
                    }}
                    className={`w-full cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                      selectedId === field.id
                        ? 'border-aura-primary bg-aura-primary-soft/30'
                        : 'border-aura-border hover:bg-aura-hover'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="m-0 text-sm font-semibold">{field.label}</p>
                        <p className="mt-1 text-sm text-aura-text">
                          Value: <strong>{field.value || '—'}</strong>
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
                        {field.outcome === 'Found' ? '✅ Found' : field.outcome}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-aura-muted">
                      Source:{' '}
                      {field.sourceDocument
                        ? `${field.sourceDocument} > Page ${field.sourcePage} > ${field.sourceClause}`
                        : '—'}
                    </p>
                    <p className="mt-1 text-xs text-aura-muted">
                      Extracted By:{' '}
                      {field.extractedBy
                        ? `${field.extractedBy}${field.correctedBy ? ` → Corrected by ${field.correctedBy}` : ''}`
                        : '—'}
                    </p>
                    {field.translated ? (
                      <p className="mt-1 text-xs text-aura-muted">
                        Language: Translated from {field.sourceLanguage ?? 'source language'}
                      </p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <SecondaryButton
                        onClick={() => {
                          setSelectedId(field.id)
                          setMessage(`Edit mode for ${field.label}.`)
                        }}
                      >
                        Edit
                      </SecondaryButton>
                      <SecondaryButton
                        onClick={() => {
                          updateField(field.id, {
                            outcome: 'Not applicable',
                            value: '—',
                            correctedBy: 'Tender Admin',
                          })
                          setMessage(`Marked ${field.id} not applicable.`)
                        }}
                      >
                        Mark N/A
                      </SecondaryButton>
                      <SecondaryButton
                        onClick={() => setMessage(`Re-extraction queued for ${field.id} (mock).`)}
                      >
                        Re-extract
                      </SecondaryButton>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          ))}
        </div>

        <Panel title="Evidence side panel">
          {selected ? (
            <div className="space-y-3 text-sm">
              <p className="m-0 font-semibold">{selected.label}</p>
              <Field label="Value">
                <TextInput
                  value={selected.value}
                  onChange={(value) =>
                    updateField(selected.id, {
                      value,
                      correctedBy: 'Tender Admin',
                      outcome: 'Found' as KtiOutcome,
                    })
                  }
                  placeholder="Value"
                />
              </Field>
              <Field label="Outcome">
                <Select
                  value={selected.outcome}
                  onChange={(outcome) =>
                    updateField(selected.id, {
                      outcome: outcome as KtiOutcome,
                      correctedBy: 'Tender Admin',
                    })
                  }
                >
                  <option>Found</option>
                  <option>Not found</option>
                  <option>Not applicable</option>
                </Select>
              </Field>
              <div className="rounded-lg border border-aura-border bg-aura-canvas p-3 text-xs">
                <p className="m-0 font-semibold">Highlighted source clause</p>
                <p className="mt-2 m-0">
                  {selected.sourceDocument
                    ? `${selected.sourceDocument} · p.${selected.sourcePage} · ${selected.sourceClause}`
                    : 'No source linked'}
                </p>
              </div>
              <div className="rounded-lg border border-aura-border p-3 text-xs">
                <p className="m-0 font-semibold">Audit trail</p>
                <p className="mt-2 m-0 text-aura-muted">
                  {selected.extractedBy ?? '—'}
                  {selected.correctedBy ? ` → corrected by ${selected.correctedBy}` : ''}
                </p>
              </div>
            </div>
          ) : (
            <p className="m-0 text-sm text-aura-muted">Select a field to highlight its source clause.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
