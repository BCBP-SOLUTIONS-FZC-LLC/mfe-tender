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
  ProgressBar,
  SecondaryButton,
  Select,
  StageProgressGraph,
  TextArea,
  TextInput,
} from '../../components/ui'
import { listStages, planStageOverride, planWorkflowStart } from '../../../application/use-cases/tender'
import type { StageWorkflow } from '../../../domain/entities/tender'
import { APP_ID } from '../../../shared/constants/app'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'

export default function StagesPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/stages')
  const t = useT(APP_ID)
  const [stages, setStages] = useEditableList('stages', () => listStages(tenderRepository))
  const [selectedId, setSelectedId] = useState('')
  const [picked, setPicked] = useState(false)
  if (!picked && stages.length > 0) {
    setPicked(true)
    setSelectedId(stages[2]?.id ?? stages[0]?.id ?? '')
  }
  const [workflow, setWorkflow] = useState('Government Tender Review V5')
  const [overrideAssignee, setOverrideAssignee] = useDraft('stage.overrideAssignee', '')
  const [overrideReason, setOverrideReason] = useDraft('stage.overrideReason', '')
  const [message, setMessage] = useState<string | null>(null)
  const selected = stages.find((s) => s.id === selectedId)

  // Workflow states come from the workflow engine as English codes; known ones are translated, others shown as sent.
  function instanceStateLabel(value: StageWorkflow['workflowInstanceState']): string {
    if (value === 'Running') return t('stages.instanceRunning')
    if (value === 'Complete') return t('stages.instanceComplete')
    if (value === 'Pending') return t('stages.instancePending')
    if (value === 'Waiting') return t('stages.instanceWaiting')
    return value
  }

  function workflowLabel(value: string): string {
    if (value === 'Government Tender Review V5') return t('stages.workflowGovernment')
    if (value === 'Commercial Fast-Track V2') return t('stages.workflowCommercial')
    if (value === 'Technical Deep Dive V3') return t('stages.workflowTechnical')
    return value
  }

  const defaultSteps = [t('stages.stepLegal'), t('stages.stepCommercial'), t('stages.stepTechnical'), t('stages.stepExecutive')]

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('stages.title')}
        subtitle={t('stages.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <Panel title={t('stages.progressGraph')}>
        <StageProgressGraph
          stages={stages.map((s) => ({
            name: s.stageName,
            progress: s.progress,
            state: s.stageState,
          }))}
        />
      </Panel>

      <Panel title={t('stages.workflowManager')}>
        <DataTable headers={[t('stages.colStage'), t('stages.colStatus'), t('stages.colProgress'), '']}>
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
                  {instanceStateLabel(stage.workflowInstanceState)}
                </Badge>
              </td>
              <td className="px-2 py-3">
                <div className="max-w-[10rem]">
                  <ProgressBar value={stage.progress} />
                  <p className="mt-1 text-xs text-aura-muted">{stage.progress}%</p>
                </div>
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setSelectedId(stage.id)}>{t('stages.manage')}</SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      {selected ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={t('stages.selectingWorkflow')}>
            <p className="m-0 text-sm text-aura-muted">{t('stages.currentWorkflow')}</p>
            <Field label={t('stages.workflow')}>
              <Select value={workflow} onChange={setWorkflow}>
                <option value="Government Tender Review V5">{t('stages.workflowGovernment')}</option>
                <option value="Commercial Fast-Track V2">{t('stages.workflowCommercial')}</option>
                <option value="Technical Deep Dive V3">{t('stages.workflowTechnical')}</option>
              </Select>
            </Field>
            <UpdateOnly>
            <div className="mt-3 flex flex-wrap gap-2">
              <SecondaryButton onClick={() => setMessage(t('stages.previewMessage', { workflow: workflowLabel(workflow) }))}>
                {t('stages.previewSteps')}
              </SecondaryButton>
              <PrimaryButton
                onClick={() => {
                  const start = planWorkflowStart(selected, workflow)
                  if (!start.ok) {
                    recordAction('stage_workflow_start', 'failure')
                    setMessage(t('stages.stageClosed', { stage: selected.stageName }))
                    return
                  }
                  recordAction('stage_workflow_start', 'success')
                  setStages((prev) => prev.map((s) => (s.id === selected.id ? { ...s, ...start.patch } : s)))
                  setMessage(t('stages.startedMessage', { workflow: workflowLabel(workflow), stage: selected.stageName }))
                }}
              >
                {t('stages.startWorkflow')}
              </PrimaryButton>
            </div>
            </UpdateOnly>
            <ol className="mt-4 m-0 list-decimal space-y-1 ps-5 text-sm">
              {(selected.steps ?? defaultSteps).map(
                (step) => (
                  <li key={step}>{step}</li>
                ),
              )}
            </ol>
            {selected.pausedReason ? (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                {t('stages.paused', { reason: selected.pausedReason })}
              </p>
            ) : null}
          </Panel>

          <Panel title={t('stages.assigneeOverrides')}>
            <p className="m-0 text-sm">
              {t('stages.original')} <strong>{selected.assignees[0] ?? t('stages.unassigned')}</strong>
            </p>
            <div className="mt-3">
              <Field label={t('stages.override')}>
                <TextInput
                  value={overrideAssignee}
                  onChange={setOverrideAssignee}
                  placeholder={t('stages.overridePlaceholder')}
                />
              </Field>
            </div>
            <div className="mt-3">
              <Field label={t('stages.reason')}>
                <TextArea
                  value={overrideReason}
                  onChange={setOverrideReason}
                  placeholder={t('stages.reasonPlaceholder')}
                  rows={2}
                />
              </Field>
            </div>
            <UpdateOnly>
            <div className="mt-3">
              <PrimaryButton
                onClick={() => {
                  const override = planStageOverride(selected.assignees, overrideAssignee, overrideReason)
                  if (!override.ok) {
                    recordAction('stage_override', 'failure')
                    setMessage(t('stages.overrideRequired'))
                    return
                  }
                  recordAction('stage_override', 'success')
                  setStages((prev) =>
                    prev.map((s) => (s.id === selected.id ? { ...s, assignees: override.assignees } : s)),
                  )
                  setMessage(t('stages.overrideApplied', { assignee: override.assignee, reason: override.reason }))
                }}
              >
                {t('stages.applyOverride')}
              </PrimaryButton>
            </div>
            </UpdateOnly>
          </Panel>
        </div>
      ) : null}
    </div>
  )
}
