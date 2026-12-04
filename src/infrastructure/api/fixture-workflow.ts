// Fixture adapters for the Workflow and identity ports: they back the standalone page and the tests, and each port
// can be swapped for its API adapter on its own (app/providers/composition.ts). They answer from MOCK_STAGES, so a
// fixture Stage shows the same runs it does through the repository.
import type { StageRun } from '../../domain/entities/stage-run'
import type { PeoplePort, RunEventSource, StageStartPort, WorkflowCatalogPort, WorkflowRunPort } from '../../domain/repositories/workflow-ports'
import { MOCK_STAGES } from './tender-fixtures'

const STEPS = MOCK_STAGES[2]!.runs[0]!.versionNodes!
const WORKFLOWS = [
  { id: 'wf-government-review', key: 'government-review', name: 'Government Tender Review', description: '', activeVersionId: 'wfv-government-review-5', activeVersionNumber: 5, hasDraft: false, isValid: true },
  { id: 'wf-commercial-fast-track', key: 'commercial-fast-track', name: 'Commercial Fast-Track', description: '', activeVersionId: 'wfv-commercial-2', activeVersionNumber: 2, hasDraft: false, isValid: true },
  { id: 'wf-technical-deep-dive', key: 'technical-deep-dive', name: 'Technical Deep Dive', description: '', activeVersionId: 'wfv-technical-3', activeVersionNumber: 3, hasDraft: true, isValid: false },
]

/** Four steps in a row (the fixture Drafting Stage's), laid out so the viewer can draw them. */
const FIXTURE_BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" id="d" targetNamespace="x">
  <bpmn:process id="p" isExecutable="true">
    ${STEPS.map((n, i) => `<bpmn:userTask id="${n.nodeId}" name="${n.name}">${i > 0 ? `<bpmn:incoming>f${i}</bpmn:incoming>` : ''}${i < STEPS.length - 1 ? `<bpmn:outgoing>f${i + 1}</bpmn:outgoing>` : ''}</bpmn:userTask>`).join('')}
    ${STEPS.slice(1).map((n, i) => `<bpmn:sequenceFlow id="f${i + 1}" sourceRef="${STEPS[i]!.nodeId}" targetRef="${n.nodeId}"/>`).join('')}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="g"><bpmndi:BPMNPlane id="pl" bpmnElement="p">
    ${STEPS.map((n, i) => `<bpmndi:BPMNShape id="s${i}" bpmnElement="${n.nodeId}"><dc:Bounds x="${40 + i * 160}" y="40" width="120" height="70"/></bpmndi:BPMNShape>`).join('')}
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`

export const fixtureWorkflowCatalog: WorkflowCatalogPort = {
  listActiveWorkflows: async () => WORKFLOWS.map((w) => ({ ...w })),
  getVersionBpmn: async () => FIXTURE_BPMN,
  getVersionNodes: async (_workflowId, versionId) => ({ versionId, versionNumber: 5, nodes: STEPS.map((n) => ({ ...n })), waits: [] }),
}

const allRuns = (): StageRun[] => MOCK_STAGES.flatMap((s) => s.runs)

export const fixtureWorkflowRuns: WorkflowRunPort = {
  listRuns: async (subjectId) => (subjectId ? allRuns() : []),
  getRun: async (instanceId) => {
    const run = allRuns().find((r) => r.id === instanceId)
    if (!run) throw new Error(`no fixture run ${instanceId}`)
    return run
  },
  listTaskAssignees: async (taskId) => allRuns().flatMap((r) => r.tasks).find((t) => t.id === taskId)?.assignees.map((a) => a.userId) ?? [],
  listEvents: async (instanceId) => ({ events: allRuns().find((r) => r.id === instanceId)?.events ?? [] }),
}

/** Starts nothing: the engine is not called until Tender's start route exists. */
export const fixtureStageStart: StageStartPort = {
  live: false,
  start: async ({ stageKey, workflowId }) => ({
    id: `fixture-run-${stageKey}`,
    workflowId,
    workflowVersionId: workflowId,
    businessKey: stageKey,
    status: 'RUNNING',
    currentNodeKeys: [],
    savedNodeKeys: [],
    startedBy: { userId: 'fixture' },
    startedAt: '2026-12-01T00:00:00Z',
    recordVersion: 1,
    tasks: [],
  }),
}

const PEOPLE = [
  { userId: 'u-Civil Lead', displayName: 'Civil Lead', level: 'reviewer' as const },
  { userId: 'u-HSE', displayName: 'HSE', level: 'preparator' as const },
  { userId: 'u-Commercial', displayName: 'Commercial', level: 'approver' as const },
]

export const fixturePeople: PeoplePort = {
  departmentMembers: async () => PEOPLE.map(({ userId, level }) => ({ userId, level })),
  levelLabels: async () => [
    { code: 'preparator', displayName: 'Preparator' },
    { code: 'reviewer', displayName: 'Reviewer' },
    { code: 'approver', displayName: 'Approver' },
  ],
  users: async (ids) => ({
    users: PEOPLE.filter((p) => ids.includes(p.userId)).map(({ userId, displayName }) => ({ userId, displayName })),
    missing: ids.filter((id) => !PEOPLE.some((p) => p.userId === id)),
  }),
}

/** Never fires: the fixture data does not change by itself. */
export const fixtureEventSource: RunEventSource = { subscribe: () => () => undefined }
