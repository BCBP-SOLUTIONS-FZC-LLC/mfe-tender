import { createTestPlatform } from '@bcbp-solutions-fzc-llc/frontend-sdk/testing'
import { ProblemError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { describe, expect, it, vi } from 'vitest'
import type { LlmOperation } from '../../../src/domain/events/tender-events'
import type { LlmPort } from '../../../src/domain/repositories/llm-port'
import { createFixtureLlm } from '../../../src/infrastructure/api/fixture-llm'
import { llmCallStarted } from '../../../src/infrastructure/telemetry/metrics'
import { observeLlm } from '../../../src/infrastructure/telemetry/observed-llm'
import { rgProblem } from '../../fixtures/problem'

function setup(port: LlmPort) {
  const platform = createTestPlatform()
  const finished = vi.fn()
  const telemetry = { llmCallStarted: vi.fn((op: LlmOperation) => (outcome: 'success' | 'error') => finished(op, outcome)) }
  return { platform, finished, observed: observeLlm(port, telemetry), telemetry }
}

describe('observeLlm', () => {
  it('counts and answers every call, and is as live as the port it wraps', async () => {
    const { platform, finished, observed } = setup(createFixtureLlm())
    expect(observed.live).toBe(false)
    await observed.proposeRole({ content: 'bill of quantities' })
    await observed.requiredInputCheck({ tenderId: 't', capability: 'c', sectionTypes: ['method'] })
    await observed.startGeneration({ tenderId: 't', capability: 'c', targetRef: 'd', requestedMode: 'automation', recipients: [], idempotencyKey: 'k' })
    await observed.collectionForTender('tnd-1')
    await observed.collectionGrants('col-tnd-1')
    await observed.reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: 'k' })
    expect(finished.mock.calls.map((c) => c.join(':'))).toEqual([
      'propose_role:success', 'required_input_check:success', 'start_generation:success', 'collection_for_tender:success', 'collection_grants:success', 're_extract:success',
    ])
    expect(platform.spans).toEqual([]) // the trace is the SDK HTTP client's; this remote opens none (the shell shares no /tracing)
    expect(platform.logs).toEqual([])
  })

  it('reports a live port as the api adapter in its logs', async () => {
    const { platform, observed } = setup({ ...createFixtureLlm(), live: true, collectionGrants: async () => Promise.reject(await rgProblem('RETRIEVAL_FAILED', 503)) })
    await expect(observed.collectionGrants('c')).rejects.toBeDefined()
    expect(platform.logs.find((l) => l.body === 'R&G call failed')!.attributes).toMatchObject({ adapter: 'api' })
  })

  it('logs a fault at warn with only its operation, status, code and trace id, and counts an error', async () => {
    const { platform, finished, observed } = setup({ ...createFixtureLlm(), reExtract: async () => Promise.reject(await rgProblem('RETRIEVAL_FAILED', 503)) })
    await expect(observed.reExtract({ tenderId: 'secret-tender', schemaRef: 's', idempotencyKey: 'k' })).rejects.toBeInstanceOf(ProblemError)
    expect(finished).toHaveBeenCalledWith('re_extract', 'error')
    const log = platform.logs.find((l) => l.body === 'R&G call failed')!
    expect(log.level).toBe('warn')
    expect(log.attributes).toMatchObject({ operation: 're_extract', status: 503, errorCode: 'RETRIEVAL_FAILED', traceId: 'trace-123' })
    expect(JSON.stringify(log.attributes)).not.toContain('secret-tender')
  })

  it('logs a refusal at info and counts it as an answered call', async () => {
    const { platform, finished, observed } = setup({ ...createFixtureLlm(), startGeneration: async () => Promise.reject(await rgProblem('QUOTA_EXHAUSTED', 429)) })
    await expect(observed.startGeneration({ tenderId: 't', capability: 'c', targetRef: 'd', requestedMode: 'automation', recipients: [], idempotencyKey: 'k' })).rejects.toBeDefined()
    expect(finished).toHaveBeenCalledWith('start_generation', 'success')
    expect(platform.logs.find((l) => l.body === 'R&G call refused')?.level).toBe('info')
  })

  it('counts a network or timeout fault as an error, and logs only its kind', async () => {
    const { platform, finished, observed } = setup({ ...createFixtureLlm(), collectionGrants: async () => Promise.reject(new TypeError('secret detail')) })
    await expect(observed.collectionGrants('c')).rejects.toBeInstanceOf(TypeError)
    expect(finished).toHaveBeenCalledWith('collection_grants', 'error')
    const log = platform.logs.find((l) => l.body === 'R&G call failed')!
    expect(log.attributes).toMatchObject({ kind: 'TypeError' })
    expect(JSON.stringify(log.attributes)).not.toContain('secret detail')
  })

  it('neither logs nor counts an abort: it is the person cancelling', async () => {
    const aborted = Object.assign(new Error('aborted'), { name: 'AbortedError' })
    const { platform, finished, observed } = setup({ ...createFixtureLlm(), reExtract: async () => Promise.reject(aborted) })
    await expect(observed.reExtract({ tenderId: 't', schemaRef: 's', idempotencyKey: 'k' })).rejects.toBe(aborted)
    expect(platform.logs).toEqual([])
    expect(finished).not.toHaveBeenCalled()
  })
})

describe('llmCallStarted', () => {
  it('records the operation, the outcome and the seconds once', () => {
    const record = vi.fn()
    const done = llmCallStarted('re_extract', record)
    done('success')
    done('error')
    expect(record).toHaveBeenCalledTimes(1)
    expect(record).toHaveBeenCalledWith('re_extract', 'success', expect.any(Number))
  })
})
