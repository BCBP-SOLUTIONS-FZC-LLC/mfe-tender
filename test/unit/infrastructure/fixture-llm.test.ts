import { describe, expect, it } from 'vitest'
import { createFixtureLlm } from '../../../src/infrastructure/api/fixture-llm'

describe('fixture LlmPort', () => {
  it('proposes a role only for a bill of quantities, and is not live', async () => {
    const llm = createFixtureLlm()
    expect(llm.live).toBe(false)
    expect(await llm.proposeRole({ content: 'the BoQ', filename: 'a.pdf' })).toMatchObject({ role: 'Commercial Documents' })
    expect(await llm.proposeRole({ content: 'text', filename: 'boq.xlsx' })).toMatchObject({ role: 'Commercial Documents' })
    expect(await llm.proposeRole({ content: 'nothing relevant' })).toBeUndefined()
  })

  it('answers the same run for the same Idempotency-Key, a new one for a new key', async () => {
    const llm = createFixtureLlm()
    const input = { tenderId: 't', capability: 'c', targetRef: 'd', requestedMode: 'automation' as const, recipients: [], idempotencyKey: 'k' }
    const first = await llm.startGeneration(input)
    const again = await llm.startGeneration(input)
    const other = await llm.startGeneration({ ...input, idempotencyKey: 'k2' })
    expect(first.replay).toBe(false)
    expect(again).toEqual({ ...first, replay: true })
    expect(other.generationId).not.toBe(first.generationId)
  })

  it('blocks a bill-of-quantities section and no other, and finds the tender collection', async () => {
    const llm = createFixtureLlm()
    const check = await llm.requiredInputCheck({ tenderId: 't', capability: 'c', sectionTypes: ['bill_of_quantities', 'method'] })
    expect(check.perSection['bill_of_quantities']!.blocking).toBe(true)
    expect(check.perSection['method']!.blocking).toBe(false)
    expect(await llm.collectionForTender('tnd-1')).toMatchObject({ id: 'col-tnd-1', tenderId: 'tnd-1' })
    expect((await llm.collectionGrants('col-tnd-1')).entries).toHaveLength(2)
  })
})
