// Contract harness: runs an adapter through the real SDK ApiClient with a stubbed fetch, then checks what it sent
// and what it was given against the vendored Swagger (test/contract/swagger, pinned by SHA-256 in PIN.json): the
// operation exists for the method and path, every query name is declared, and the answer a fixture stands in for
// validates against the status' schema with no field the schema does not know. The Workflow files are OpenAPI 3,
// the IAM files Swagger 2; both are indexed the same way.
import { createApiClient } from '@bcbp-solutions-fzc-llc/frontend-sdk/http'
import Ajv, { type ValidateFunction } from 'ajv'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { vi } from 'vitest'
import { parse } from 'yaml'

const DIR = join(__dirname, 'swagger')

type Schema = Record<string, unknown>
type Json = Record<string, any>
interface Doc {
  basePath?: string
  paths: Record<string, Json>
  definitions?: Record<string, Schema>
  components?: { schemas?: Record<string, Schema>; parameters?: Record<string, Json>; responses?: Record<string, Json> }
}

export const SERVICES = ['workflow-definition-service', 'workflow-execution-service', 'workflow-stream-gateway', 'iam-org-membership', 'iam-tender-acl', 'iam-user-profile', 'llm-retrieval-generation'] as const
export type Service = (typeof SERVICES)[number]

/** OpenAPI 3.0's `nullable` without a `type` (an allOf) is invalid for Ajv: rewrite it as `null` or the schema. */
function dropBareNullable(node: unknown): void {
  if (Array.isArray(node)) return node.forEach(dropBareNullable)
  if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>
    Object.values(o).forEach(dropBareNullable)
    if ('nullable' in o && !('type' in o)) {
      const { nullable, ...rest } = o
      for (const k of Object.keys(o)) delete o[k]
      if (nullable) o['anyOf'] = [{ type: 'null' }, rest]
      else Object.assign(o, rest)
    }
  }
}

const docs = new Map<Service, Doc>(
  SERVICES.map((s) => {
    const doc = parse(readFileSync(join(DIR, `${s}.yaml`), 'utf8')) as Doc
    dropBareNullable(doc)
    return [s, doc]
  }),
)
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const

interface Indexed {
  service: Service
  path: string
  full: string
  method: string
  op: Json
  pathParameters: Json[]
  regex: RegExp
}

const index: Indexed[] = []
for (const [service, doc] of docs) {
  const base = doc.basePath && doc.basePath !== '/' ? doc.basePath.replace(/\/$/, '') : ''
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = item[method] as Json | undefined
      if (!op) continue
      const full = `${base}${path}`
      const regex = new RegExp(`^${full.split(/(\{[^}]+\})/).map((p) => (p.startsWith('{') ? '[^/]+' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`)
      index.push({ service, path, full, method: method.toUpperCase(), op, pathParameters: (item['parameters'] as Json[] | undefined) ?? [], regex })
    }
  }
}

export function findOperation(method: string, pathname: string): Indexed {
  const hits = index.filter((o) => o.method === method && o.regex.test(pathname))
  if (hits.length === 0) throw new Error(`no Swagger operation for ${method} ${pathname}`)
  hits.sort((a, b) => b.full.replace(/\{[^}]+\}/g, '').length - a.full.replace(/\{[^}]+\}/g, '').length)
  return hits[0]!
}

const ajv = new Ajv({ strict: false, allErrors: true, validateFormats: false })
const validators = new Map<string, ValidateFunction>()

const refName = (ref: string) => ref.slice(ref.lastIndexOf('/') + 1)

/** Follows `$ref` for a schema, a parameter or a response object. */
function deref(doc: Doc, node: Json | undefined): Json | undefined {
  const ref = node?.['$ref']
  if (typeof ref !== 'string') return node
  const name = refName(ref)
  const target = ref.includes('/components/parameters/') ? doc.components?.parameters?.[name] : ref.includes('/components/responses/') ? doc.components?.responses?.[name] : (doc.components?.schemas?.[name] ?? doc.definitions?.[name])
  return deref(doc, target as Json | undefined)
}

function validator(service: Service, schema: Schema): ValidateFunction {
  const key = `${service}:${JSON.stringify(schema)}`
  let v = validators.get(key)
  if (!v) {
    const doc = docs.get(service)!
    v = ajv.compile({ ...schema, definitions: doc.definitions, components: doc.components })
    validators.set(key, v)
  }
  return v
}

/** The properties a schema declares, through `$ref` and `allOf` at any depth. */
function collectProps(doc: Doc, schema: Json | undefined): Record<string, Json> {
  const s = deref(doc, schema)
  if (!s) return {}
  const out: Record<string, Json> = { ...((s['properties'] as Record<string, Json>) ?? {}) }
  for (const part of (s['allOf'] as Json[] | undefined) ?? []) Object.assign(out, collectProps(doc, part))
  return out
}

/** Keys in `value` the schema does not declare (an object with `properties` and no `additionalProperties`). */
function unknownKeys(doc: Doc, schema: Json | undefined, value: unknown, path: string): string[] {
  const s = deref(doc, schema)
  if (!s || value === null || typeof value !== 'object') return []
  if (Array.isArray(value)) return value.flatMap((v, i) => unknownKeys(doc, s['items'] as Json | undefined, v, `${path}[${i}]`))
  const props = collectProps(doc, s)
  if (Object.keys(props).length === 0) return []
  const open = s['additionalProperties'] !== undefined
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => (k in props ? unknownKeys(doc, props[k], v, `${path}.${k}`) : open ? [] : [`${path}.${k}`]))
}

export interface Captured {
  method: string
  /** The path as the server would route it: percent-decoded, with the `/api` prefix. */
  pathname: string
  rawPath: string
  query: [string, string][]
  headers: Record<string, string>
  body: unknown
}

/** The schema an answer's status declares: OpenAPI 3 `content`, or Swagger 2 `schema`. */
function answerSchema(doc: Doc, op: Json, status: number): { declared: boolean; schema?: Json } {
  const response = deref(doc, op['responses']?.[String(status)])
  if (!response) return { declared: false }
  if (response['schema']) return { declared: true, schema: response['schema'] }
  const content = response['content'] as Record<string, { schema?: Json }> | undefined
  const media = content ? (content['application/json'] ?? content['application/problem+json'] ?? Object.values(content)[0]) : undefined
  return { declared: true, schema: media?.schema }
}

export interface Conformance {
  service: Service
  swaggerPath: string
  problems: string[]
}

/** Whether a captured call, and the answer it was given, conform to the Swagger. */
export function conformance(call: Captured, answer: { status: number; body?: unknown }): Conformance {
  const hit = findOperation(call.method, call.pathname)
  const doc = docs.get(hit.service)!
  const out: string[] = []

  const params = [...hit.pathParameters, ...((hit.op['parameters'] as Json[] | undefined) ?? [])].map((p) => deref(doc, p)!)
  const declaredQuery = new Set(params.filter((p) => p['in'] === 'query').map((p) => p['name'] as string))
  for (const [name] of call.query) if (!declaredQuery.has(name)) out.push(`query ${name} is not declared by ${hit.method} ${hit.path}`)
  if (call.body !== undefined && !hit.op['requestBody'] && !params.some((p) => p['in'] === 'body')) out.push(`${hit.method} ${hit.path} takes no body`)
  // WF-UX-1: identity, roles and departments are the gateway's to add, never this remote's.
  for (const h of Object.keys(call.headers)) if (/^x-(user|tenant|department|roles?)/i.test(h)) out.push(`sent an identity header ${h}`)

  const { declared, schema } = answerSchema(doc, hit.op, answer.status)
  if (!declared) out.push(`${hit.method} ${hit.path} declares no ${answer.status} answer`)
  else if (schema && answer.body !== undefined) {
    const validate = validator(hit.service, schema)
    if (!validate(answer.body)) out.push(...(validate.errors ?? []).map((e) => `answer ${answer.status}${e.instancePath} ${e.message}`))
    out.push(...unknownKeys(doc, schema, answer.body, `answer ${answer.status}`).map((k) => `${k} is not in the Swagger`))
  } else if (schema && answer.status !== 204) out.push(`${answer.status} should carry a body`)
  return { service: hit.service, swaggerPath: hit.path, problems: out }
}

/** Whether a captured request's JSON body is what the operation's `requestBody` schema allows: valid, and no key it does not declare. */
export function requestProblems(call: Captured): string[] {
  const hit = findOperation(call.method, call.pathname)
  const doc = docs.get(hit.service)!
  const content = deref(doc, hit.op['requestBody'])?.['content'] as Record<string, { schema?: Json }> | undefined
  const schema = content?.['application/json']?.schema
  if (!schema) return call.body === undefined ? [] : [`${hit.method} ${hit.path} declares no JSON body`]
  if (call.body === undefined) return []
  const validate = validator(hit.service, schema)
  const out = validate(call.body) ? [] : (validate.errors ?? []).map((e) => `request${e.instancePath} ${e.message}`)
  return [...out, ...unknownKeys(doc, schema, call.body, 'request').map((k) => `${k} is not in the Swagger`)]
}

/** Replaces fetch: records each request and answers with what `reply` queued. */
export function stubServer() {
  const calls: Captured[] = []
  const answers: { status: number; body?: unknown }[] = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input instanceof Request ? input : new URL(String(input), 'http://localhost/'), init)
    const url = new URL(req.url)
    const text = await req.text()
    calls.push({
      method: req.method,
      pathname: decodeURIComponent(url.pathname),
      rawPath: url.pathname,
      query: [...url.searchParams.entries()],
      headers: Object.fromEntries(req.headers.entries()),
      body: text ? JSON.parse(text) : undefined,
    })
    const a = answers.shift() ?? { status: 200, body: {} }
    return a.status === 204 || a.body === undefined
      ? new Response(null, { status: a.status })
      : new Response(JSON.stringify(a.body), { status: a.status, headers: { 'content-type': a.status >= 400 ? 'application/problem+json' : 'application/json' } })
  })
  return {
    calls,
    reply(status: number, body?: unknown) {
      answers.push({ status, ...(body !== undefined ? { body } : {}) })
    },
  }
}

export const client = () => createApiClient({ mfe: 'tenders' })
export const TENANT = '6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b'
