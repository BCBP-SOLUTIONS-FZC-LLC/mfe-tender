import { lazy, Suspense, useMemo, useState } from 'react'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { navigate } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { MessageBanner, Panel, SecondaryButton } from '../../components/ui'
import type { GraphStep } from '../../components/RunProgressGraph'
import { openTaskOn, stepStates, type StepState } from '../../../application/use-cases/tender'
import type { StageRun } from '../../../domain/entities/stage-run'
import { APP_ID } from '../../../shared/constants/app'
import { useWorkflowServices } from '../../features/workflow/services'
import { useVersionBpmn } from '../../features/workflow/useVersionBpmn'

// bpmn-js is large: its own chunk, loaded when a run's graph is first shown (LLD §15 item 24).
const RunProgressGraph = lazy(() => import('../../components/RunProgressGraph'))

/** The run's progress on the pinned version: the read-only BPMN graph, and the same steps as a keyboard-usable list. */
export default function RunGraphPanel({ run }: { run: StageRun }) {
  const t = useT(APP_ID)
  const basePath = useWorkflowServices()?.basePath ?? ''
  const { xml, failed } = useVersionBpmn(run.workflowId, run.workflowVersionId)
  const [graphFailed, setGraphFailed] = useState(false)

  // One literal t() per state; the list and the graph badges share it.
  function stateLabel(state: StepState): string {
    switch (state) {
      case 'current':
        return t('stages.stepCurrent')
      case 'done':
        return t('stages.stepDone')
      case 'sent-back':
        return t('stages.stepSentBack')
      case 'skipped':
        return t('stages.stepSkipped')
      case 'stopped':
        return t('stages.stepStopped')
      default:
        return t('stages.stepWaiting')
    }
  }

  const nodes = run.versionNodes
  const states = stepStates(run)
  const steps = useMemo<GraphStep[]>(
    () =>
      (nodes ?? []).map((n) => {
        const state = stepStates({ currentNodeKeys: run.currentNodeKeys, tasks: run.tasks, versionNodes: nodes })[n.nodeKey]!
        return { elementId: n.nodeId, state, label: stateLabel(state), clickable: openTaskOn(run, n.nodeKey) !== undefined }
      }),
    // stateLabel reads only the catalogue, which does not change while the page is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes, run.currentNodeKeys, run.tasks],
  )

  // A step with an open task opens it in the dashboard (B2), through the shell, never this remote's own router.
  function openTask(nodeKey: string) {
    const taskId = openTaskOn(run, nodeKey)
    if (taskId) navigate('dashboard', `${basePath}/dashboard?task=${encodeURIComponent(taskId)}`)
  }

  if (!nodes) return <MessageBanner tone="info">{t('stages.detailsUnavailable')}</MessageBanner>

  return (
    <Panel title={t('stages.runGraph')}>
      {failed || graphFailed ? (
        <MessageBanner tone="warning">{t('stages.graphUnavailable')}</MessageBanner>
      ) : xml ? (
        <Suspense fallback={<p className="m-0 text-sm text-aura-muted">{t('stages.graphLoading')}</p>}>
          <RunProgressGraph
            xml={xml}
            steps={steps}
            title={t('stages.graphTitle', { workflow: run.workflowName ?? t('stages.detailsUnavailable') })}
            onStepClick={(elementId) => {
              const node = nodes.find((n) => n.nodeId === elementId)
              if (node) openTask(node.nodeKey)
            }}
            onError={() => setGraphFailed(true)}
          />
        </Suspense>
      ) : (
        <p className="m-0 text-sm text-aura-muted">{t('stages.graphLoading')}</p>
      )}
      <ol className="m-0 mt-3 list-decimal space-y-1 ps-5 text-sm">
        {nodes.map((n) => (
          <li key={n.nodeKey} className="flex flex-wrap items-center gap-2">
            <span>{n.name ?? n.nodeId}</span>
            <span className="text-xs text-aura-muted">{stateLabel(states[n.nodeKey]!)}</span>
            {openTaskOn(run, n.nodeKey) ? <SecondaryButton onClick={() => openTask(n.nodeKey)}>{t('stages.openTask')}</SecondaryButton> : null}
          </li>
        ))}
      </ol>
    </Panel>
  )
}
