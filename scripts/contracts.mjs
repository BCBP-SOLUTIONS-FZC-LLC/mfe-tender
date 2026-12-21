// Pins and checks the vendored Swagger files (test/contract/swagger): the three Workflow services, the two IAM
// services this remote reads, IAM's Tender ACL service and LLM Retrieval & Generation (R&G).
//   node scripts/contracts.mjs pin [WORKFLOW_DIR [IAM_DIR [TENDER_ACL_DIR [RG_DIR]]]]    copy the files and rewrite PIN.json
//   node scripts/contracts.mjs check [WORKFLOW_DIR [IAM_DIR [TENDER_ACL_DIR [RG_DIR]]]]  compare the sources with the pin and print what differs
// WORKFLOW_DIR defaults to WORKFLOW_SWAGGER_DIR, else ../docs/workflow-swagger; IAM_DIR to IAM_SWAGGER_DIR, else
// ../docs/IAM_swagger; TENDER_ACL_DIR to TENDER_ACL_SWAGGER_DIR, else ../../IAM/iam-tender-acl/docs/swagger (its
// `swagger.yaml` is vendored as `iam-tender-acl.yaml`); RG_DIR to RG_SWAGGER_DIR, else ../docs/llm_swagger/01-llm-retrieval-generation
// (`swagger.yaml`, vendored as `llm-retrieval-generation.yaml`). The services publish no version tag for these files, so the pin is the SHA-256 of each one.
// Read the diff before re-pinning.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const VENDOR = join(ROOT, 'test/contract/swagger')
const [mode = 'check', workflowArg, iamArg, tenderAclArg, rgArg] = process.argv.slice(2)
const GROUPS = [
  { dir: resolve(workflowArg ?? process.env.WORKFLOW_SWAGGER_DIR ?? join(ROOT, '../docs/workflow-swagger')), files: ['workflow-definition-service', 'workflow-execution-service', 'workflow-stream-gateway'].map((n) => `${n}.yaml`) },
  { dir: resolve(iamArg ?? process.env.IAM_SWAGGER_DIR ?? join(ROOT, '../docs/IAM_swagger')), files: ['iam-org-membership', 'iam-user-profile'].map((n) => `${n}.yaml`) },
  { dir: resolve(rgArg ?? process.env.RG_SWAGGER_DIR ?? join(ROOT, '../docs/llm_swagger/01-llm-retrieval-generation')), files: [['swagger.yaml', 'llm-retrieval-generation.yaml']] },
  { dir: resolve(tenderAclArg ?? process.env.TENDER_ACL_SWAGGER_DIR ?? join(ROOT, '../../IAM/iam-tender-acl/docs/swagger')), files: [['swagger.yaml', 'iam-tender-acl.yaml']] },
]
/** A group's file is its name in the source folder and in test/contract/swagger, or `[source, vendored]` when they differ. */
const pair = (f) => (Array.isArray(f) ? f : [f, f])
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')

for (const { dir } of GROUPS) {
  if (!existsSync(dir)) {
    console.error(`No Swagger folder at ${dir}. Pass it as an argument or set WORKFLOW_SWAGGER_DIR, IAM_SWAGGER_DIR or TENDER_ACL_SWAGGER_DIR (R&G: RG_SWAGGER_DIR).`)
    process.exit(2)
  }
}

if (mode === 'pin') {
  const files = {}
  for (const { dir, files: entries } of GROUPS) {
    for (const entry of entries) {
      const [source, f] = pair(entry)
      copyFileSync(join(dir, source), join(VENDOR, f))
      files[f] = sha(join(VENDOR, f))
    }
  }
  const pin = JSON.parse(readFileSync(join(VENDOR, 'PIN.json'), 'utf8'))
  writeFileSync(join(VENDOR, 'PIN.json'), `${JSON.stringify({ ...pin, pinnedOn: new Date().toISOString().slice(0, 10), files }, null, 2)}\n`)
  console.log(`Pinned ${Object.keys(files).length} files`)
} else {
  const pin = JSON.parse(readFileSync(join(VENDOR, 'PIN.json'), 'utf8'))
  let drift = 0
  for (const { dir, files: entries } of GROUPS) {
    for (const entry of entries) {
      const [source, f] = pair(entry)
      if (sha(join(dir, source)) !== pin.files[f]) {
        drift++
        console.log(`DIFFERS  ${f}`)
      }
    }
  }
  console.log(drift === 0 ? 'The Swagger files match the pin.' : `${drift} file(s) differ from the pin: read the diff, update the adapters and fixtures, then re-pin.`)
  process.exit(drift === 0 ? 0 : 1)
}
