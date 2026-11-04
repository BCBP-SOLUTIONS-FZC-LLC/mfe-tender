import { useState } from 'react'
import {
  Badge,
  DataTable,
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Select,
  StageProgressGraph,
  TextArea,
  TextInput,
} from '../../components/tender/ui'
import { MOCK_STAGES } from '../../mocks/tenders'

export default function StagesPage() {
  const [stages, setStages] = useState(MOCK_STAGES)
  const [selectedId, setSelectedId] = useState(stages[2]?.id ?? '')
  const [workflow, setWorkflow] = useState('Government Tender Review V5')
  const [overrideAssignee, setOverrideAssignee] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const selected = stages.find((s) => s.id === selectedId)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stages & Workflows"
        subtitle="Workflow manager with progress, step preview and assignee overrides."
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <Panel title="Progress graph">
        <StageProgressGraph
          stages={stages.map((s) => ({
            name: s.stageName,
            progress: s.progress,
            state: s.stageState,
          }))}
        />
      </Panel>

      <Panel title="Workflow Manager">
        <DataTable headers={['Stage', 'Status', 'Progress', '']}>
          {stages.map((stage) => (
            <tr
              key={stage.id}
              className={`border-b border-aura-border/70 last:border-0 ${
                stage.id === selectedId ? 'bg-aura-primary-soft/40' : ''
              }`}
            >
              <td className="px-2 py-3 font-medium">{stage.stageName}</td>
              <td className="px-2 py-3">
                <Badge tone={stage.stageState === 'Complete' ? 'green' : stage.stageState === 'In progress' ? 'blue' : 'neutral'}>
                  {stage.workflowInstanceState}
                </Badge>
              </td>
              <td className="px-2 py-3">
                <div className="max-w-[10rem]">
                  <ProgressBar value={stage.progress} />
                  <p className="mt-1 text-xs text-aura-muted">{stage.progress}%</p>
                </div>
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setSelectedId(stage.id)}>Manage</SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      {selected ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Selecting Workflow">
            <p className="m-0 text-sm text-aura-muted">Current Workflow</p>
            <Field label="Workflow">
              <Select value={workflow} onChange={setWorkflow}>
                <option>Government Tender Review V5</option>
                <option>Commercial Fast-Track V2</option>
                <option>Technical Deep Dive V3</option>
              </Select>
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setMessage(`Step preview for ${workflow} (mock).`)}>
                Preview Steps
              </SecondaryButton>
              <PrimaryButton
                onClick={() => {
                  setStages((prev) =>
                    prev.map((s) =>
                      s.id === selected.id
                        ? {
                            ...s,
                            workflowBinding: workflow,
                            stageState: 'In progress',
                            workflowInstanceState: 'Running',
                          }
                        : s,
                    ),
                  )
                  setMessage(`Started workflow ${workflow} on ${selected.stageName}.`)
                }}
              >
                Start workflow
              </PrimaryButton>
            </div>
            <ol className="mt-4 m-0 list-decimal space-y-1 pl-5 text-sm">
              {(selected.steps ?? ['Legal Review', 'Commercial Review', 'Technical Approval', 'Executive Signoff']).map(
                (step) => (
                  <li key={step}>{step}</li>
                ),
              )}
            </ol>
            {selected.pausedReason ? (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                Paused: {selected.pausedReason}
              </p>
            ) : null}
          </Panel>

          <Panel title="Assignee Overrides">
            <p className="m-0 text-sm">
              Original: <strong>{selected.assignees[0] ?? 'Unassigned'}</strong>
            </p>
            <div className="mt-3">
              <Field label="Override">
                <TextInput
                  value={overrideAssignee}
                  onChange={setOverrideAssignee}
                  placeholder="Senior Counsel"
                />
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Reason">
                <TextArea
                  value={overrideReason}
                  onChange={setOverrideReason}
                  placeholder="Resource availability"
                  rows={2}
                />
              </Field>
            </div>
            <div className="mt-3">
              <PrimaryButton
                onClick={() => {
                  if (!overrideAssignee.trim() || !overrideReason.trim()) {
                    setMessage('Override requires assignee and reason.')
                    return
                  }
                  setStages((prev) =>
                    prev.map((s) =>
                      s.id === selected.id
                        ? {
                            ...s,
                            assignees: [...new Set([overrideAssignee.trim(), ...s.assignees])],
                          }
                        : s,
                    ),
                  )
                  setMessage(
                    `Override applied: ${overrideAssignee.trim()} — ${overrideReason.trim()}`,
                  )
                }}
              >
                Apply override
              </PrimaryButton>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  )
}
