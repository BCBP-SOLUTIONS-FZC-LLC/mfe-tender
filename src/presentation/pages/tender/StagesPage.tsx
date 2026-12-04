import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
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
  StageProgressGraph,
  TextArea,
  TextInput,
} from '../../components/ui'
import { failedBranches, instanceStatusLabel, listStages, pauseReason, planStageOverride, planWorkflowStart, runForStage, stageProgress } from '../../../application/use-cases/tender'
import type { StageRun } from '../../../domain/entities/stage-run'
import type { TenderDetail } from '../../../domain/entities/tender'
import { APP_ID } from '../../../shared/constants/app'
import { ManageRunsOnly } from '../../features/tender/useTenderAccess'
import RunGraphPanel from './RunGraphPanel'
import StartPreviewPanel from './StartPreviewPanel'
import { useWorkflowServices } from '../../features/workflow/services'
import { useStageRuns } from '../../features/workflow/useStageRuns'
import { useEditableList } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import { newId, useActorName } from '../../../shared/hooks/useActor'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { tr } from '../../components/styles'

export default function StagesPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/stages')
  const t = useT(APP_ID)
  const { tender } = useOutletContext<{ tender: TenderDetail }>()
  const [storedStages, setStages] = useEditableList('stages', () => listStages(tenderRepository))
  // Rows saved before a Stage carried its runs (0.1.0) have none: read them as having no run.
  const ownStages = storedStages.map((s) => ({ ...s, runs: (s as { runs?: StageRun[] }).runs ?? [] }))
  const runsState = useStageRuns(tender.id)
  const hasWorkflow = useWorkflowServices() !== null
  // With the Execution API on, each Stage shows the joined runs whose business key is its id; otherwise its own.
  const stages = runsState.status === 'ready' ? ownStages.map((s) => ({ ...s, runs: runsState.runs.filter((r) => r.businessKey === s.id) })) : ownStages
  const [selectedId, setSelectedId] = useState('')
  const [picked, setPicked] = useState(false)
  if (!picked && stages.length > 0) {
    setPicked(true)
    setSelectedId(stages[2]?.id ?? stages[0]?.id ?? '')
  }
  const [overrideAssignee, setOverrideAssignee] = useDraft('stage.overrideAssignee', '')
  const [overrideReason, setOverrideReason] = useDraft('stage.overrideReason', '')
  const [message, setMessage] = useState<string | null>(null)
  const selected = stages.find((s) => s.id === selectedId)
  const actor = useActorName()
  const selectedRuns = selected ? runForStage(selected.runs, selected.id) : { earlier: [] as StageRun[] }
  const selectedRun = selectedRuns.live ?? selectedRuns.earlier[0]
  const pause = selectedRun?.status === 'PAUSED' ? pauseReason(selectedRun.events ?? []) : undefined

  // Engine statuses are upper-case codes; known ones are translated with one literal t() each, others shown as sent.
  function runStatusLabel(run: StageRun | undefined): string {
    if (!run) return t('stages.noRun')
    switch (instanceStatusLabel(run.status)) {
      case 'running':
        return t('stages.statusRunning')
      case 'paused':
        return t('stages.statusPaused')
      case 'completed':
        return t('stages.statusCompleted')
      case 'terminated':
        return t('stages.statusTerminated')
      case 'failed':
        return t('stages.statusFailed')
      case 'degraded':
        return t('stages.statusDegraded')
      default:
        return run.status
    }
  }

  const stageRun = (stageId: string) => runForStage(stages.find((s) => s.id === stageId)?.runs ?? [], stageId)
  const stageProgressOf = (stage: (typeof stages)[number]): number | null => {
    const live = stageRun(stage.id).live ?? stageRun(stage.id).earlier[0]
    return live ? stageProgress(live) : stage.stageState === 'Complete' ? 100 : 0
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('stages.title')}
        subtitle={t('stages.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}
      {runsState.status === 'loading' ? <MessageBanner tone="info">{t('stages.runsLoading')}</MessageBanner> : null}
      {runsState.status === 'failed' ? (
        <MessageBanner tone="warning">{runsState.failure === 'forbidden' ? t('stages.runsForbidden') : t('stages.runsUnavailable')}</MessageBanner>
      ) : null}

      <Panel title={t('stages.progressGraph')}>
        <StageProgressGraph
          stages={stages.map((s) => ({
            name: s.stageName,
            progress: stageProgressOf(s) ?? 0,
            state: s.stageState,
          }))}
        />
      </Panel>

      <Panel title={t('stages.workflowManager')}>
        <DataTable headers={[t('stages.colStage'), t('stages.colStatus'), t('stages.colProgress'), '']}>
          {stages.map((stage) => (
            <tr
              key={stage.id}
              className={`${tr} ${
                stage.id === selectedId ? 'bg-aura-primary-soft/40' : ''
              }`}
            >
              <td className="px-2 py-3 font-medium">{stage.stageName}</td>
              <td className="px-2 py-3">
                <Badge tone={stage.stageState === 'Complete' ? 'green' : stage.stageState === 'In progress' ? 'blue' : 'neutral'}>
                  {runStatusLabel(stageRun(stage.id).live ?? stageRun(stage.id).earlier[0])}
                </Badge>
              </td>
              <td className="px-2 py-3">
                <div className="max-w-[10rem]">
                  {stageProgressOf(stage) === null ? (
                    <p className="m-0 text-xs text-aura-muted">{t('stages.detailsUnavailable')}</p>
                  ) : (
                    <>
                      <ProgressBar value={stageProgressOf(stage) ?? 0} />
                      <p className="mt-1 text-xs text-aura-muted">{stageProgressOf(stage)}%</p>
                    </>
                  )}
                </div>
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setSelectedId(stage.id)}>{t('stages.manage')}</SecondaryButton>
                {stage.runs.length > 0 ? (
                  <Link className="ms-3 text-sm text-[color:var(--aura-primary-ink)] underline" to={`/tenders/${tender.id}/stages/${encodeURIComponent(stage.id)}`}>
                    {t('stages.viewRun')}
                  </Link>
                ) : null}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      {selectedRun && hasWorkflow ? <RunGraphPanel run={selectedRun} /> : null}

      {selected && hasWorkflow ? (
        <StartPreviewPanel
          onStart={(workflow, changed) => {
            const start = planWorkflowStart(selected, workflow.name, { runId: newId('run'), now: new Date().toISOString(), by: { userId: 'me', name: actor } })
            if (!start.ok) {
              recordAction('stage_workflow_start', 'failure')
              setMessage(t('stages.stageClosed', { stage: selected.stageName }))
              return
            }
            recordAction('stage_workflow_start', 'success')
            setStages((prev) => prev.map((s) => (s.id === selected.id ? { ...s, ...start.patch } : s)))
            setMessage(t('stages.startedNotLive', { workflow: workflow.name, stage: selected.stageName, changed }))
          }}
        />
      ) : null}

      {selected ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={t('stages.currentRun')}>
            {!selectedRun ? <p className="m-0 text-sm text-aura-muted">{t('stages.noRun')}</p> : null}
            {selectedRun ? (
              <p className="mt-3 m-0 text-sm">
                {selectedRun.workflowName
                  ? t('stages.workflowVersion', { workflow: selectedRun.workflowName, version: selectedRun.versionNumber ?? '?' })
                  : t('stages.detailsUnavailable')}
              </p>
            ) : null}
            {selectedRun ? (
              <p className="mt-3 m-0 text-sm">
                {t('stages.currentAssignees')}{' '}
                <strong>
                  {selectedRun.tasks
                    .filter((task) => selectedRun.currentNodeKeys.includes(task.nodeKey))
                    .flatMap((task) => task.assignees)
                    .map((person) => person.name ?? t('stages.unknownUser'))
                    .join(', ') || t('stages.noAssignees')}
                </strong>
              </p>
            ) : null}
            {selectedRun?.status === 'PAUSED' ? (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                {pause?.reason ? t('stages.paused', { reason: pause.reason }) : t('stages.pausedNoReason')}
              </p>
            ) : null}
            {selectedRun?.status === 'DEGRADED' ? (
              <MessageBanner tone="warning">
                {t('stages.needsAttention')}
                {(() => {
                  const keys = failedBranches(selectedRun, selectedRun.events ?? [])
                  const steps = keys.map((key) => selectedRun.versionNodes?.find((n) => n.nodeKey === key)?.name ?? key)
                  return steps.length > 0 ? ` ${t('stages.failedSteps', { steps: steps.join(', ') })}` : ''
                })()}
              </MessageBanner>
            ) : null}
            {selectedRuns.earlier.length > 0 && selectedRuns.live ? (
              <div className="mt-3">
                <p className="m-0 text-sm font-medium">{t('stages.earlierRuns')}</p>
                <ul className="m-0 mt-1 list-disc space-y-1 ps-5 text-xs text-aura-muted">
                  {selectedRuns.earlier.map((r) => (
                    <li key={r.id}>{t('stages.earlierRun', { workflow: r.workflowName ?? t('stages.detailsUnavailable'), status: runStatusLabel(r) })}</li>
                  ))}
                </ul>
              </div>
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
            <ManageRunsOnly>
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
            </ManageRunsOnly>
          </Panel>
        </div>
      ) : null}
    </div>
  )
}
