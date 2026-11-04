import { useState } from 'react'
import {
  Badge,
  DataTable,
  MessageBanner,
  MetricTile,
  PageHeader,
  Panel,
  SecondaryButton,
  formatWhen,
} from '../../components/tender/ui'
import { MOCK_SUBMISSION } from '../../mocks/tenders'

export default function SubmissionPage() {
  const record = MOCK_SUBMISSION
  const [message, setMessage] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Submission Record"
        subtitle="Audit-sealed submission with artifact hashes and snapshot."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <Panel title="Audit-Sealed Panel">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile label="Submission ID" value={record.id} />
          <MetricTile label="Submitted By" value={record.issuedBy} />
          <MetricTile label="Submission Time" value={formatWhen(record.submittedAt)} />
          <MetricTile label="Channel" value={record.channel} />
        </div>
      </Panel>

      <Panel title="Delivered Artifacts">
        <DataTable headers={['Artifact', 'SHA-256', 'Integrity', '']}>
          {record.deliverables.map((d) => (
            <tr key={d.name} className="border-b border-aura-border/70 last:border-0">
              <td className="px-2 py-3 font-medium">{d.name}</td>
              <td className="px-2 py-3 font-mono text-xs">{d.sha256}</td>
              <td className="px-2 py-3">
                {d.verified ? <Badge tone="green">SHA256 ✓</Badge> : <Badge tone="amber">Pending</Badge>}
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setMessage(`Download started for ${d.name} (mock).`)}>
                  Download
                </SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Snapshot Section">
          <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
            <li>Open gaps: {record.outstandingGaps}</li>
            <li>Clarifications: {record.outstandingClarifications}</li>
            <li>Final workflow state: {record.finalWorkflowState}</li>
          </ul>
        </Panel>
        <Panel title="External inputs">
          <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
            {record.externalInputs.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
