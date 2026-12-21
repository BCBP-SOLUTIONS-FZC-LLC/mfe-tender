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

describe('fixture LlmPort scenarios', () => {
  it.each([
    ['BoQ-rev2.xlsx', 'Commercial Documents'],
    ['Addendum_05.pdf', 'Addenda'],
    ['Tech-Spec.pdf', 'Technical Documents'],
    ['General-Conditions.pdf', 'Legal Documents'],
    ['Site-visit-notes.docx', 'Site Photos'],
    ['ITT.pdf', 'Client Documents'],
  ])('proposes a role for %s: %s', async (filename, role) => {
    expect(await createFixtureLlm().proposeRole({ content: 'x', filename })).toMatchObject({ role, taxonomyVersion: 'fixture-1' })
  })

  it('makes tnd-1001 reduced, tnd-1002 clean, tnd-1003 degraded and clamped, tnd-1004 refused', async () => {
    const llm = createFixtureLlm()
    const run = (tenderId: string) => llm.reExtract({ tenderId, schemaRef: 's', idempotencyKey: 'k' })
    expect(await run('tnd-1001')).toMatchObject({ tier: 'PARTIAL', reduced: true, refused: false })
    expect(await run('tnd-1002')).toMatchObject({ tier: 'SUPPORTED', reduced: false, markers: [] })
    const degraded = await run('tnd-1003')
    expect(degraded).toMatchObject({ tier: 'INSUFFICIENT', reduced: true })
    expect(degraded.markers).toHaveLength(8)
    expect(degraded.eligibility).toMatchObject({ clamped: true, effectiveMode: 'assistance' })
    expect(await run('tnd-1004')).toMatchObject({ refused: true, fields: {} })
  })

  it('names what each kind of section needs', async () => {
    const check = await createFixtureLlm().requiredInputCheck({ tenderId: 't', capability: 'c', sectionTypes: ['bill_of_quantities', 'pricing_summary', 'reference_projects', 'technical_standards', 'method_statement'] })
    const per = check.perSection
    expect(per['bill_of_quantities']).toMatchObject({ blocking: true, missingRoles: ['Bill of quantities'] })
    expect(per['pricing_summary']).toMatchObject({ blocking: true, missingRoles: ['Site survey'], emptyCollections: ['Pricing history'] })
    expect(per['reference_projects']).toMatchObject({ blocking: false, emptyCollections: ['Reference library'] })
    expect(per['technical_standards']!.unresolvedEntities).toHaveLength(2)
    expect(per['method_statement']).toMatchObject({ blocking: false, missingRoles: [] })
  })

  it('clamps the generation on tnd-1003 and shows a frozen collection with many grants, and none on tnd-1004', async () => {
    const llm = createFixtureLlm()
    const input = { capability: 'c', targetRef: 'd', requestedMode: 'automation' as const, recipients: [], idempotencyKey: 'k' }
    expect((await llm.startGeneration({ ...input, tenderId: 'tnd-1003' })).eligibility.clamped).toBe(true)
    expect((await llm.startGeneration({ ...input, tenderId: 'tnd-1001', idempotencyKey: 'k2' })).eligibility.clamped).toBe(false)
    expect((await llm.collectionForTender('tnd-1003'))!.status).toBe('frozen')
    const many = await llm.collectionGrants('col-tnd-1003')
    expect(many.entries.map((e) => e.level)).toEqual(['generate', 'answer', 'search', 'admin', 'answer', 'a_level_from_a_newer_r_and_g'])
    expect(many.entries.some((e) => e.subjectType === 'group')).toBe(true)
    expect(await llm.collectionGrants('col-tnd-1004')).toEqual({ boundSeconds: 60, entries: [] })
  })
})
