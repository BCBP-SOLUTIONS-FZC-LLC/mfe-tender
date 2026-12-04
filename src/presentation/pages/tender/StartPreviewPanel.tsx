import { useState } from 'react'
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { navigate } from '@bcbp-solutions-fzc-llc/frontend-sdk/nav'
import { Badge, Field, MessageBanner, Panel, PrimaryButton, SecondaryButton, Select } from '../../components/ui'
import { planStartOverrides } from '../../../application/use-cases/tender'
import type { VersionNode } from '../../../domain/entities/stage-run'
import type { WorkflowSummary } from '../../../domain/entities/workflow'
import { APP_ID } from '../../../shared/constants/app'
import { StartWorkflowOnly } from '../../features/tender/useTenderAccess'
import { useWorkflowServices } from '../../features/workflow/services'
import { useActiveWorkflows, useDepartmentMembers, useLevelLabels, usePersonNames, useVersionPlan } from '../../features/workflow/useStartPlan'

type Props = {
  /** Called with the picked workflow and how many steps were given to someone other than their default. */
  onStart: (workflow: WorkflowSummary, changedSteps: number) => void
}

/** One step's Change picker: the department's members at the step's level (IAM P-9), named through users:batch. */
function StepPicker({ node, value, onChange }: { node: VersionNode; value: string | undefined; onChange: (userId: string | undefined) => void }) {
  const t = useT(APP_ID)
  const members = useDepartmentMembers(node.iamDepartmentId)
  const eligible = (members.data ?? []).filter((m) => m.level === node.roleLevel).map((m) => m.userId)
  const names = usePersonNames(eligible)
  if (members.loading) return <span className="text-xs text-aura-muted">{t('stages.peopleLoading')}</span>
  if (members.failed) return <span className="text-xs text-aura-muted">{t('stages.peopleUnavailable')}</span>
  if (eligible.length === 0) return <span className="text-xs text-aura-muted">{t('stages.noEligible')}</span>
  return (
    <Field label={t('stages.pickPerson', { step: node.name ?? node.nodeId })}>
      <Select value={value ?? ''} onChange={(v) => onChange(v || undefined)}>
        <option value="">{t('stages.defaultOption')}</option>
        {eligible.map((id) => (
          <option key={id} value={id}>
            {names.data?.find((n) => n.userId === id)?.displayName ?? t('runActivity.unknownUser')}
          </option>
        ))}
      </Select>
    </Field>
  )
}

/**
 * The workflow picker and the start preview (LLD §6.5, §7.10): the active workflows, the chosen version's steps with
 * their department, level and default people, a Change picker per step that builds `override_map`, and the outside
 * waits. Starting is the fixture action until Tender's start route exists, and says so.
 */
export default function StartPreviewPanel({ onStart }: Props) {
  const t = useT(APP_ID)
  const basePath = useWorkflowServices()?.basePath ?? ''
  const workflows = useActiveWorkflows()
  const labels = useLevelLabels()
  const [chosen, setChosen] = useState('')
  const [picks, setPicks] = useState<Record<string, string | undefined>>({})
  const [changing, setChanging] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const all = workflows.data ?? []
  const pickable = all.filter((w) => w.isValid && w.activeVersionId)
  const invalid = all.filter((w) => !w.isValid)
  const selected = pickable.find((w) => w.id === chosen)
  const plan = useVersionPlan(selected?.id, selected?.activeVersionId)
  const nodes = plan.data?.nodes ?? []
  const names = usePersonNames([...nodes.flatMap((n) => n.defaultUserIds), ...Object.values(picks).flatMap((id) => (id ? [id] : []))])
  const nameOf = (id: string) => names.data?.find((n) => n.userId === id)?.displayName ?? t('runActivity.unknownUser')
  // The tenant's label for a level, else the code as sent.
  const levelOf = (code: string) => labels.data?.find((l) => l.code === code)?.displayName ?? code

  function choose(id: string) {
    setChosen(id)
    setPicks({})
    setChanging(null)
    setMessage(null)
  }

  function start() {
    if (!selected) return
    const overrides = planStartOverrides(nodes, picks)
    if (!overrides.ok) {
      setMessage(t('stages.startPlanInvalid'))
      return
    }
    onStart(selected, Object.keys(overrides.overrideMap ?? {}).length)
  }

  if (workflows.loading) return <Panel title={t('stages.selectingWorkflow')}><p className="m-0 text-sm text-aura-muted">{t('stages.workflowsLoading')}</p></Panel>
  if (workflows.failed) return <Panel title={t('stages.selectingWorkflow')}><MessageBanner tone="warning">{t('stages.workflowsUnavailable')}</MessageBanner></Panel>

  return (
    <Panel title={t('stages.selectingWorkflow')}>
      {all.length === 0 ? (
        <p className="m-0 text-sm text-aura-muted">{t('stages.noWorkflows')}</p>
      ) : (
        <>
          <Field label={t('stages.workflow')}>
            <Select value={chosen} onChange={choose}>
              <option value="">{t('stages.chooseWorkflow')}</option>
              {pickable.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.activeVersionNumber ? t('stages.workflowVersion', { workflow: w.name, version: w.activeVersionNumber }) : w.name}
                </option>
              ))}
            </Select>
          </Field>
          {invalid.length > 0 ? (
            <ul className="m-0 mt-2 list-none space-y-1 p-0 text-sm">
              {invalid.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-2">
                  <span>{w.name}</span>
                  <Badge tone="amber">{t('stages.statusDegraded')}</Badge>
                  <span className="text-xs text-aura-muted">{t('stages.workflowInvalid')}</span>
                  <SecondaryButton onClick={() => navigate('workflows', `${basePath}/workflows/${encodeURIComponent(w.id)}`)}>{t('stages.openDesigner')}</SecondaryButton>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}

      {selected && plan.loading ? <p className="mt-3 text-sm text-aura-muted">{t('stages.planLoading')}</p> : null}
      {selected && plan.failed ? <div className="mt-3"><MessageBanner tone="warning">{t('stages.planUnavailable')}</MessageBanner></div> : null}

      {selected && plan.data ? (
        <div className="mt-4">
          <p className="m-0 text-sm font-medium">{t('stages.previewStepsHeading')}</p>
          <ol className="m-0 mt-2 list-decimal space-y-3 ps-5 text-sm">
            {nodes.map((node) => {
              const picked = picks[node.nodeKey]
              return (
                <li key={node.nodeKey}>
                  <span className="font-medium">{node.name ?? node.nodeId}</span>
                  <span className="text-aura-muted">{` — ${t('stages.stepDepartment', { department: node.departmentLabel, level: levelOf(node.roleLevel) })}`}</span>
                  <div className="text-xs text-aura-muted">
                    {picked
                      ? t('stages.changedTo', { person: nameOf(picked) })
                      : node.defaultUserIds.length > 0
                        ? t('stages.defaultPeople', { people: node.defaultUserIds.map(nameOf).join(', ') })
                        : t('stages.noDefault')}
                  </div>
                  <StartWorkflowOnly>
                    <div className="mt-1 flex flex-wrap items-end gap-2">
                      {changing === node.nodeKey ? (
                        <StepPicker node={node} value={picked} onChange={(userId) => setPicks((p) => ({ ...p, [node.nodeKey]: userId }))} />
                      ) : node.iamDepartmentId ? (
                        <SecondaryButton onClick={() => setChanging(node.nodeKey)}>{t('stages.changePerson')}</SecondaryButton>
                      ) : (
                        <span className="text-xs text-aura-muted">{t('stages.departmentUnknown')}</span>
                      )}
                      {picked ? <SecondaryButton onClick={() => setPicks((p) => ({ ...p, [node.nodeKey]: undefined }))}>{t('stages.resetPerson')}</SecondaryButton> : null}
                    </div>
                  </StartWorkflowOnly>
                </li>
              )
            })}
          </ol>
          {plan.data.waits.length > 0 ? (
            <div className="mt-3">
              <p className="m-0 text-sm font-medium">{t('stages.waitsHeading')}</p>
              <ul className="m-0 mt-1 list-disc space-y-1 ps-5 text-sm">
                {plan.data.waits.map((w) => (
                  <li key={w.key}>{t('stages.waitMessage', { message: w.message })}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {message ? <div className="mt-3"><MessageBanner tone="info">{message}</MessageBanner></div> : null}
      <StartWorkflowOnly>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PrimaryButton onClick={start} disabled={!selected || !plan.data}>
            {t('stages.startWorkflow')}
          </PrimaryButton>
          <span className="text-xs text-aura-muted">{t('stages.startNotLive')}</span>
        </div>
      </StartWorkflowOnly>
    </Panel>
  )
}
