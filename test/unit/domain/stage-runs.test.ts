import { describe, expect, it } from 'vitest'
import type { RunEvent, StageRun, VersionNode } from '../../../src/domain/entities/stage-run'
import {
  allowedInterventions,
  encodeWaitKey,
  failedBranches,
  instanceStatusLabel,
  isLiveStatus,
  pauseReason,
  planStartOverrides,
  openTaskOn,
  runForStage,
  stepStates,
  stageProgress,
} from '../../../src/domain/rules/stage-runs'

const node = (nodeKey: string, defaultUserIds: string[] = []): VersionNode => ({ nodeKey, nodeId: nodeKey, stageType: 'review', roleLevel: 'reviewer', departmentLabel: 'Eng', defaultUserIds })
const run = (over: Partial<StageRun> = {}): StageRun => ({
  id: 'r', workflowId: 'w', workflowVersionId: 'v', businessKey: 's1', status: 'RUNNING', currentNodeKeys: [], savedNodeKeys: [],
  startedBy: { userId: 'u' }, startedAt: '2026-11-01T00:00:00Z', recordVersion: 1, tasks: [], ...over,
})
const ev = (eventType: string, at: string, over: Partial<RunEvent> = {}): RunEvent => ({ id: at, instanceId: 'r', eventType, payload: {}, occurredAt: at, ...over })
const task = (nodeKey: string, status: StageRun['tasks'][number]['status']) => ({ id: nodeKey, nodeKey, status, assigneeMode: 'single' as const, assigneeCount: 1, recordVersion: 1, assignees: [] })

describe('runForStage', () => {
  it('picks the one live run and lists the others newest first', () => {
    const a = run({ id: 'a', status: 'COMPLETED', startedAt: '2026-09-01T00:00:00Z' })
    const b = run({ id: 'b', status: 'TERMINATED', startedAt: '2026-10-01T00:00:00Z' })
    const c = run({ id: 'c', status: 'PAUSED', startedAt: '2026-11-01T00:00:00Z' })
    const other = run({ id: 'x', businessKey: 's2' })
    const out = runForStage([a, b, c, other], 's1')
    expect(out.live?.id).toBe('c')
    expect(out.earlier.map((r) => r.id)).toEqual(['b', 'a'])
  })
  it('has no live run when all are finished or none exist', () => {
    expect(runForStage([run({ status: 'FAILED' })], 's1').live).toBeUndefined()
    expect(runForStage([], 's1')).toEqual({ live: undefined, earlier: [] })
  })
  it('knows live statuses', () => {
    expect(['RUNNING', 'PAUSED', 'DEGRADED'].every((s) => isLiveStatus(s as StageRun['status']))).toBe(true)
    expect(isLiveStatus('COMPLETED')).toBe(false)
  })
})

describe('stageProgress', () => {
  it('counts completed steps of the version, once each', () => {
    const r = run({ versionNodes: [node('a'), node('b'), node('c'), node('d')], tasks: [task('a', 'COMPLETED'), task('a', 'COMPLETED'), task('b', 'IN_PROGRESS'), task('zzz', 'COMPLETED')] })
    expect(stageProgress(r)).toBe(25)
  })
  it('is 100 when complete, null when the steps are unknown or empty', () => {
    expect(stageProgress(run({ status: 'COMPLETED' }))).toBe(100)
    expect(stageProgress(run())).toBeNull()
    expect(stageProgress(run({ versionNodes: [] }))).toBeNull()
  })
})

describe('instanceStatusLabel', () => {
  it('maps every engine status and flags an unknown one', () => {
    expect(['RUNNING', 'PAUSED', 'COMPLETED', 'TERMINATED', 'FAILED', 'DEGRADED', 'NEW'].map(instanceStatusLabel)).toEqual(['running', 'paused', 'completed', 'terminated', 'failed', 'degraded', 'unknown'])
  })
})

describe('pauseReason', () => {
  it('reads the latest pause, an admin when it has an actor and the system when not', () => {
    expect(pauseReason([ev('INSTANCE_PAUSED', '2026-11-01T10:00:00Z', { actor: { userId: 'u1' }, payload: { reason: ' Client hold ' } })])).toEqual({ initiator: 'admin', actorUserId: 'u1', reason: 'Client hold' })
    expect(pauseReason([ev('INSTANCE_PAUSED', '2026-11-01T10:00:00Z', { payload: { reason: 4 } })])).toEqual({ initiator: 'system', reason: undefined })
  })
  it('is none when never paused or resumed since', () => {
    expect(pauseReason([])).toBeUndefined()
    expect(pauseReason([ev('INSTANCE_RESUMED', '2026-11-02T00:00:00Z'), ev('INSTANCE_PAUSED', '2026-11-01T00:00:00Z')])).toBeUndefined()
    expect(pauseReason([ev('TASK_CREATED', '2026-11-01T00:00:00Z')])).toBeUndefined()
  })
})

describe('failedBranches', () => {
  it('lists the nodes named by degraded events, only for a degraded run', () => {
    const events = [ev('INSTANCE_DEGRADED', '1', { nodeKey: 'a' }), ev('INSTANCE_DEGRADED', '2', { nodeKey: 'a' }), ev('INSTANCE_DEGRADED', '3'), ev('TASK_FAILED', '4', { nodeKey: 'b' })]
    expect(failedBranches({ status: 'DEGRADED' }, events)).toEqual(['a'])
    expect(failedBranches({ status: 'RUNNING' }, events)).toEqual([])
  })
})

describe('planStartOverrides', () => {
  const nodes = [node('a', ['u1']), node('b', ['u2', 'u3']), node('c')]
  it('builds the override map and skips a step picked back to its only default', () => {
    expect(planStartOverrides(nodes, { a: 'u1', b: 'u9', c: undefined })).toEqual({ ok: true, overrideMap: { b: 'u9' } })
  })
  it('is empty when nothing changes and refuses an unknown step', () => {
    expect(planStartOverrides(nodes, {})).toEqual({ ok: true })
    expect(planStartOverrides(nodes, { nope: 'u1' })).toEqual({ ok: false, failure: 'unknown-node' })
  })
})

describe('allowedInterventions', () => {
  it('follows the status', () => {
    expect(allowedInterventions({ status: 'RUNNING', savedNodeKeys: [] })).toEqual(['pause', 'cancel', 'terminate', 'forceForward'])
    expect(allowedInterventions({ status: 'PAUSED', savedNodeKeys: [] })).toEqual(['resume', 'cancel', 'terminate'])
    expect(allowedInterventions({ status: 'DEGRADED', savedNodeKeys: [] })).toEqual(['pause', 'resume', 'cancel', 'terminate', 'forceForward', 'forceBack'])
    expect(allowedInterventions({ status: 'RUNNING', savedNodeKeys: ['x'] })).toContain('forceBack')
    expect(allowedInterventions({ status: 'COMPLETED', savedNodeKeys: [] })).toEqual([])
  })
})

describe('encodeWaitKey', () => {
  it('percent-encodes the slash and the hash', () => {
    expect(encodeWaitKey('Ops/Prepare#Boundary_Withdraw')).toBe('Ops%2FPrepare%23Boundary_Withdraw')
  })
})

describe('stepStates', () => {
  it('marks the current step, then the strongest task status, and a step with no task as waiting', () => {
    const r = run({
      currentNodeKeys: ['cur'],
      versionNodes: ['cur', 'stop', 'back', 'skip', 'done', 'wait'].map((k) => node(k)),
      tasks: [task('cur', 'IN_PROGRESS'), task('cur', 'COMPLETED'), task('stop', 'FAILED'), task('stop', 'COMPLETED'), task('back', 'DEFERRED'), task('skip', 'SUPERSEDED'), task('done', 'COMPLETED')],
    })
    expect(stepStates(r)).toEqual({ cur: 'current', stop: 'stopped', back: 'sent-back', skip: 'skipped', done: 'done', wait: 'waiting' })
  })
  it('is empty without the version\'s steps', () => {
    expect(stepStates(run())).toEqual({})
  })
})

describe('openTaskOn', () => {
  it('finds the open task of a step, and none for a finished or unknown step', () => {
    const r = run({ tasks: [task('a', 'COMPLETED'), { ...task('b', 'READY'), id: 'open-b' }] })
    expect(openTaskOn(r, 'b')).toBe('open-b')
    expect(openTaskOn(r, 'a')).toBeUndefined()
    expect(openTaskOn(r, 'zzz')).toBeUndefined()
  })
})

describe('activityKind', () => {
  it('names each event type the log emits and reads anything else, or a reserved type, as other', async () => {
    const { activityKind } = await import('../../../src/domain/rules/stage-runs')
    expect(['INSTANCE_STARTED', 'INSTANCE_FORCE_ROUTED', 'TASK_SLA_BREACHED', 'TASK_CLAIMED'].map(activityKind)).toEqual(['instance-started', 'instance-force-routed', 'task-sla-breached', 'task-claimed'])
    expect(['TASK_REJECTED', 'COMMENT_ADDED', 'RESOURCE_LINKED', 'SOMETHING_NEW', ''].map(activityKind)).toEqual(['other', 'other', 'other', 'other', 'other'])
  })
})

describe('eventConcerns', () => {
  it('means "re-read" for a poll tick, and for a live event only when it is about this tender or one of its runs', async () => {
    const { eventConcerns } = await import('../../../src/domain/rules/stage-runs')
    const scope = { subjectId: 'tnd-1', instanceIds: ['r1', 'r2'] }
    expect(eventConcerns(undefined, scope)).toBe(true)
    expect(eventConcerns({ subjectId: 'tnd-1' }, scope)).toBe(true)
    expect(eventConcerns({ instanceId: 'r2' }, scope)).toBe(true)
    expect(eventConcerns({ subjectId: 'tnd-2', instanceId: 'r9' }, scope)).toBe(false)
    expect(eventConcerns({}, scope)).toBe(false)
  })
})
