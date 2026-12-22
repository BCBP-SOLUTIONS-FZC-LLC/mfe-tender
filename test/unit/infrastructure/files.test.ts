import { describe, expect, it } from 'vitest'
import { isTextFile, readText } from '../../../src/shared/utilities/files'

describe('reading a file for R-6', () => {
  it.each([
    ['notes.txt', '', true],
    ['boq.CSV', '', true],
    ['data', 'text/plain', true],
    ['x', 'application/json', true],
    ['Tender.pdf', 'application/pdf', false],
    ['BoQ.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', false],
    ['photo.png', 'image/png', false],
  ])('%s (%s) is text: %s', (name, type, text) => {
    expect(isTextFile({ name, type })).toBe(text)
  })

  it('reads at most 1,000,000 characters of a text file, and nothing of a binary one', async () => {
    expect((await readText(new File(['a'.repeat(1_000_050)], 'a.txt', { type: 'text/plain' }))).length).toBe(1_000_000)
    expect(await readText(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }))).toBe('')
  })

  it('answers empty when the browser cannot read it', async () => {
    const broken = new File(['x'], 'a.txt', { type: 'text/plain' })
    Object.defineProperty(broken, 'text', { value: () => Promise.reject(new Error('no')) })
    expect(await readText(broken)).toBe('')
  })
})
