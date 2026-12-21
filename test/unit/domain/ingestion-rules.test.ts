import { describe, expect, it } from 'vitest'
import type { DocumentIngestion, TenderDocument } from '../../../src/domain/entities/tender'
import { describeIngestion } from '../../../src/domain/rules/ingestion-rules'
import { planDocumentRetry, planDocumentRole } from '../../../src/domain/rules/tender-rules'

const quarantined = (reason: string, cause?: string): DocumentIngestion => ({ state: 'quarantined', quarantine: { reason, cause } })

describe('describeIngestion', () => {
  it.each([
    ['unsupported_format', 'legacy_format', 'unsupported_format', ['replace_source']],
    ['size_exceeded', 'over_limit', 'size_exceeded', ['replace_source']],
    ['virus_scan_failure', 'infected', 'infected', ['replace_source']],
    ['virus_scan_failure', 'scan_inconclusive', 'scan_inconclusive', ['replace_source', 'contact_support']],
    ['out_of_taxonomy', undefined, 'out_of_taxonomy', ['supply_role']],
    ['empty_extraction', 'zero_chunks', 'empty_extraction', ['replace_source']],
    ['parse_timeout', 'stage_timeout', 'parse_timeout', ['retry_later']],
    ['embed_failure', 'retry_exhausted', 'embed_failure', ['retry_later']],
    ['embed_failure', 'invalid_vector', 'embed_failure', ['contact_support']],
    ['store_failure', 'db_rejection', 'store_failure', ['retry_later']],
    ['collection_contract_violation', 'http_4xx', 'collection_contract_violation', ['contact_support']],
    ['collection_purging', undefined, 'collection_purging', []],
    ['input_contract_violation', 'role_absent', 'input_contract_violation', ['contact_support']],
    ['limit_exceeded', 'page_cap', 'limit_exceeded', ['replace_source']],
    ['stage_failure', 'password_protected', 'password_protected', ['replace_source']],
    ['stage_failure', 'corrupt_file', 'corrupt_file', ['replace_source']],
    ['stage_failure', 'source_unavailable', 'source_unavailable', ['retry_later', 'contact_support']],
    ['stage_failure', 'source_decrypt_failed', 'source_unavailable', ['retry_later', 'contact_support']],
    ['stage_failure', 'hold_timeout', 'hold_timeout', ['retry_later']],
    ['stage_failure', 'stage_timeout', 'stage_timeout', ['retry_later']],
    ['stage_failure', 'dlq_drained', 'unclassified', ['contact_support']],
    ['stage_failure', 'unclassified', 'unclassified', ['contact_support']],
  ])('quarantine %s / %s → %s', (reason, cause, notice, actions) => {
    const view = describeIngestion(quarantined(reason as string, cause as string | undefined))
    expect(view).toMatchObject({ state: 'quarantined', tone: 'red', feedsAi: false, notice, actions })
    expect(view.details).toContain(reason as string)
  })

  it('shows a reason or cause it does not know as "Processing failed" with Copy details', () => {
    for (const q of [quarantined('brand_new'), quarantined('stage_failure', 'brand_new'), quarantined('stage_failure'), quarantined('virus_scan_failure', 'brand_new')]) {
      expect(describeIngestion(q)).toMatchObject({ notice: 'unknown', actions: ['contact_support'] })
    }
    expect(describeIngestion({ state: 'quarantined' })).toMatchObject({ notice: 'unknown', details: '' })
  })

  it('keeps stage_failed in the details to copy', () => {
    const view = describeIngestion({ state: 'quarantined', quarantine: { reason: 'stage_failure', cause: 'corrupt_file', stageFailed: 'parse' } })
    expect(view.details).toBe('stage_failure / corrupt_file / parse')
  })

  it('treats a hold as waiting, never as a failure, with no action', () => {
    expect(describeIngestion({ state: 'parsing', holdReason: 'rg_unavailable', heldSince: '2026-12-18T09:30:00Z' })).toEqual({
      state: 'parsing', tone: 'amber', feedsAi: false, actions: [], notice: 'hold', heldSince: '2026-12-18T09:30:00Z',
    })
    expect(describeIngestion({ state: 'received', holdReason: 'collection_frozen' }).notice).toBe('collection_frozen')
    expect(describeIngestion({ state: 'parsing', holdReason: 'key_access_denied' }).notice).toBe('key_access_denied')
    expect(describeIngestion({ state: 'received' })).toMatchObject({ tone: 'amber', actions: [] })
    expect(describeIngestion({ state: 'received' }).notice).toBeUndefined()
  })

  it('feeds AI only from an indexed version, and says how many pages were not read', () => {
    expect(describeIngestion({ state: 'indexed' })).toMatchObject({ tone: 'green', feedsAi: true })
    expect(describeIngestion({ state: 'indexed', pagesNeedsReview: 0 }).pagesNeedsReview).toBeUndefined()
    expect(describeIngestion({ state: 'indexed', pagesNeedsReview: 3 }).pagesNeedsReview).toBe(3)
    for (const state of ['superseded', 'purged'] as const) {
      expect(describeIngestion({ state })).toMatchObject({ tone: 'neutral', feedsAi: false })
    }
  })
})

describe('document retry and role', () => {
  const doc = { id: 'd', name: 'a.pdf', version: 'v1', role: 'X', parseStatus: 'Quarantined' } as TenderDocument

  it('retries only a quarantined version, back to received', () => {
    expect(planDocumentRetry(doc)).toEqual({ ok: true, patch: { parseStatus: 'Queued', ingestion: { state: 'received' } } })
    expect(planDocumentRetry({ ...doc, parseStatus: 'Indexed' })).toEqual({ ok: false, failure: 'not-quarantined' })
  })

  it('sets the role of a quarantined version, and needs one', () => {
    expect(planDocumentRole(doc, ' Legal Documents ')).toEqual({
      ok: true,
      patch: { role: 'Legal Documents', parseStatus: 'Queued', ingestion: { state: 'received' } },
    })
    expect(planDocumentRole(doc, ' ')).toEqual({ ok: false, failure: 'role-required' })
    expect(planDocumentRole({ ...doc, parseStatus: 'Indexed' }, 'Addenda')).toEqual({ ok: false, failure: 'not-quarantined' })
  })
})
