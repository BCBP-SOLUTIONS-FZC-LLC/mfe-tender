// The vendored Swagger files are what the contract tests trust: they must be exactly what PIN.json says, so a hand
// edit or a partial copy cannot make a wrong adapter pass. To follow the services, read the diff
// (`npm run contracts:check`), update the adapters and fixtures, then `npm run contracts:pin`.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = join(__dirname, 'swagger')
const pin = JSON.parse(readFileSync(join(DIR, 'PIN.json'), 'utf8')) as { pinnedOn: string; files: Record<string, string> }

describe('pinned Swagger', () => {
  it('has exactly the three Workflow services, the three IAM services and R&G this remote reads', () => {
    expect(Object.keys(pin.files).sort()).toEqual([
      'iam-org-membership.yaml',
      'iam-tender-acl.yaml',
      'iam-user-profile.yaml',
      'llm-retrieval-generation.yaml',
      'workflow-definition-service.yaml',
      'workflow-execution-service.yaml',
      'workflow-stream-gateway.yaml',
    ])
    expect(readdirSync(DIR).filter((f) => f.endsWith('.yaml')).sort()).toEqual(Object.keys(pin.files).sort())
  })

  it.each(Object.entries(pin.files))('%s matches its pinned SHA-256', (file, sha) => {
    expect(createHash('sha256').update(readFileSync(join(DIR, file))).digest('hex')).toBe(sha)
  })

  it('records when it was pinned', () => {
    expect(pin.pinnedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
