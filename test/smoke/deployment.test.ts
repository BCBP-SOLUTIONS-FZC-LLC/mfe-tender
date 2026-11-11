// Smoke tests of the served remote, as web-shell test/smoke/deployment.test.ts does for the shell.
// GET only, against SMOKE_BASE_URL (test/smoke/README.md). This image is a Module Federation remote
// plus a standalone page: remoteEntry.js, its manifest integrity, and the standalone SPA.
import { createHash } from 'node:crypto'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { RuntimeConfigError, setRuntimeConfig, tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { initializeCore } from '@bcbp-solutions-fzc-llc/frontend-sdk/core'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { smokeenv } from './env'

const { baseUrl, mode, environment, environmentSet } = smokeenv
const image = mode === 'image'
const CONTAINER = 'var __platform_mfe_tenders;'

interface Fetched {
  url: string
  status: number
  headers: Headers
  body: Buffer
  text: string
}

/** GET `path` (resolved against `from`, default the base URL); never follows redirects. */
async function get(path: string, from: string = baseUrl): Promise<Fetched> {
  const url = new URL(path, from).href
  let res: Response
  try {
    res = await fetch(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(20_000) })
  } catch (cause) {
    throw new Error(`GET ${url} failed: ${String((cause as Error)?.cause ?? cause)}`, { cause })
  }
  const body = Buffer.from(await res.arrayBuffer())
  return { url, status: res.status, headers: res.headers, body, text: body.toString('utf8') }
}

const where = (r: Fetched, what = '') => `GET ${r.url}${what ? `: ${what}` : ''}`
const contentType = (r: Fetched) => r.headers.get('content-type') ?? ''
const cacheControl = (r: Fetched) => r.headers.get('cache-control') ?? ''
const JS = /^(text|application)\/(javascript|ecmascript|x-javascript)\b/i
const JSON_TYPE = /^application\/([a-z.+-]*\+)?json\b/i
const HTML = /^text\/html\b/i
const APP_ROOT = /<div id=["']?app\b/

function json(r: Fetched): unknown {
  try {
    return JSON.parse(r.text) as unknown
  } catch {
    throw new Error(`${where(r)} is not JSON: ${r.text.slice(0, 200)}`)
  }
}

function expectNoCache(r: Fetched): void {
  expect(cacheControl(r), where(r, 'Cache-Control')).toMatch(/\bno-(cache|store)\b/)
}

/** The <script> tags of the document; fails on an inline one (CSP script-src 'self'). */
function scripts(r: Fetched): { src: string }[] {
  const out: { src: string }[] = []
  for (const [, attrs = '', body = ''] of r.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    expect(body.trim(), where(r, `inline script <script${attrs}>`)).toBe('')
    const src = new RegExp(`\\bsrc\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attrs)?.slice(1).find(Boolean)
    expect(src, where(r, `<script${attrs}> has no src`)).toBeDefined()
    out.push({ src: src! })
  }
  return out
}

/** /config/runtime.json validated by the SDK and set as the page config. */
async function ensureConfig(): Promise<void> {
  if (tryGetConfig()) return
  initializeCore({ serviceName: 'mfe-tender-smoke', domain: 'portal', environment })
  const r = await get('/config/runtime.json')
  expect(r.status, where(r)).toBe(200)
  try {
    setRuntimeConfig(json(r) as Parameters<typeof setRuntimeConfig>[0])
  } catch (e) {
    if (e instanceof RuntimeConfigError) throw new Error(`${where(r)} fails the SDK's validation: ${e.message}`, { cause: e })
    throw e
  }
}

beforeAll(async () => {
  const r = await get('/').catch((e: unknown) => {
    throw new Error(`smoke: nothing answers at ${baseUrl} (${String(e)}). See test/smoke/README.md.`)
  })
  expect(r.status, where(r)).toBe(200)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe(`mfe-tender smoke (${mode}, ${baseUrl})`, () => {
  describe('the standalone document', () => {
    it('GET / is index.html: the app root, uncached, every script external', async () => {
      const r = await get('/')
      expect(r.status, where(r)).toBe(200)
      expect(contentType(r), where(r, 'Content-Type')).toMatch(HTML)
      expect(r.text, where(r)).toMatch(APP_ROOT)
      expectNoCache(r)
      expect(scripts(r).length, where(r, 'external scripts')).toBeGreaterThan(0)
      expect(r.text, where(r, 'inline event handler attribute')).not.toMatch(/<[^>]+\son[a-z]+\s*=/i)
      expect(r.text, where(r, 'third-party <link>/<script> origin')).not.toMatch(/<(link|script)\b[^>]*\b(href|src)=["']?(https?:)?\/\//i)
    })

    it.each(['/tenders', '/tenders/intake', '/tenders/tnd-1001'])('the deep link %s is index.html, uncached (SPA rule)', async (path) => {
      const [index, r] = [await get('/'), await get(path)]
      expect(r.status, where(r)).toBe(200)
      expect(contentType(r), where(r, 'Content-Type')).toMatch(HTML)
      expect(r.text, where(r, 'body equals GET /')).toBe(index.text)
      expectNoCache(r)
    })

    it('each script loads same-origin, as JavaScript, and a nested route does not prefix it', async () => {
      const doc = await get('/tenders/intake')
      const tags = scripts(doc)
      expect(tags.length, where(doc, 'scripts')).toBeGreaterThan(0)
      for (const { src } of tags) {
        expect(src, where(doc, `script ${src} is root-absolute`)).toMatch(/^\//)
        expect(src, where(doc, `script ${src} is not under /tenders/`)).not.toMatch(/^\/tenders\//)
        const r = await get(src, doc.url)
        expect(new URL(r.url).origin, where(r, 'same origin')).toBe(new URL(baseUrl).origin)
        expect(r.status, where(r)).toBe(200)
        expect(contentType(r), where(r, 'Content-Type')).toMatch(JS)
        if (src.startsWith('/assets/')) expect(cacheControl(r), where(r, 'Cache-Control')).toMatch(/\bimmutable\b/)
        const map = await get(`${src}.map`, doc.url)
        expect(map.status, where(map)).toBeGreaterThanOrEqual(400)
      }
    })

    it.each(['/assets/missing.0123456789abcdef.js', '/missing.0123456789abcdef.js'])('a missing file (%s) is an error, not index.html', async (path) => {
      const r = await get(path)
      expect(r.status, where(r)).toBeGreaterThanOrEqual(400)
      expect(r.text, where(r)).not.toMatch(APP_ROOT)
      if (image) expect(r.status, where(r)).toBe(404)
    })

    // The platform's SPA rule (spa-rewrite.js), as mfe-dashboard's smoke gate: pass-through prefixes,
    // dotfiles and a missing static file are 404; a route whose last segment has a dot is still a route.
    it.each(['/config/missing.json', '/remotes/missing', '/api/v1/missing', '/otel/v1/metrics', '/csp-report', '/.env', '/.git/config', '/missing.css'])(
      '%s is 404, not index.html (SPA rule)',
      async (path) => {
        const r = await get(path)
        expect(r.text, where(r)).not.toMatch(APP_ROOT)
        if (image) expect(r.status, where(r)).toBe(404)
        else expect(r.status, where(r)).toBeGreaterThanOrEqual(400)
      },
    )

    it('a route whose last segment has a dot is index.html (SPA rule)', async () => {
      const r = await get('/tenders/ref.2026')
      expect(r.status, where(r)).toBe(200)
      expect(r.text, where(r)).toMatch(APP_ROOT)
    })
  })

  describe('remoteEntry.js', () => {
    it('defines the container global, revalidates, and allows the shell to load it cross-origin', async () => {
      const r = await get('/remoteEntry.js')
      expect(r.status, where(r)).toBe(200)
      expect(contentType(r), where(r, 'Content-Type')).toMatch(JS)
      expect(r.text.startsWith(CONTAINER), where(r, `starts with ${CONTAINER}`)).toBe(true)
      expectNoCache(r)
      expect(r.headers.get('access-control-allow-origin'), where(r, 'Access-Control-Allow-Origin')).toBe('*')
      if (image) expect(r.headers.get('cross-origin-resource-policy'), where(r, 'Cross-Origin-Resource-Policy')).toBe('cross-origin')
      expect(r.headers.get('x-content-type-options'), where(r, 'X-Content-Type-Options')).toBe('nosniff')
      const map = await get('/remoteEntry.js.map')
      expect(map.status, where(map)).toBeGreaterThanOrEqual(400)
    })

    it.skipIf(!image)('is gzip-compressed for clients that accept it', async () => {
      // node:http, not fetch: fetch decompresses and drops Content-Encoding before the test can see it.
      const headers = await new Promise<Headers>((resolve, reject) => {
        const url = new URL('/remoteEntry.js', baseUrl)
        const request = url.protocol === 'https:' ? httpsRequest : httpRequest
        const req = request(url, { headers: { 'accept-encoding': 'gzip' } }, (res) => {
          res.resume()
          const pairs = Object.entries(res.headers).flatMap(([name, value]) => (value == null ? [] : [[name, Array.isArray(value) ? value.join(', ') : value]]) as [string, string][])
          resolve(new Headers(pairs))
        })
        req.on('error', reject)
        req.end()
      })
      expect(headers.get('content-encoding'), 'GET /remoteEntry.js: Content-Encoding').toBe('gzip')
      expect(headers.get('vary') ?? '', 'GET /remoteEntry.js: Vary').toMatch(/accept-encoding/i)
    })

    it('remote-manifest-entry.json integrity matches the served remoteEntry.js', async () => {
      const manifest = await get('/remote-manifest-entry.json')
      expect(manifest.status, where(manifest)).toBe(200)
      expect(contentType(manifest), where(manifest, 'Content-Type')).toMatch(JSON_TYPE)
      const tenders = (json(manifest) as { tenders?: { integrity?: string; ownerDomain?: string } }).tenders
      const integrity = tenders?.integrity
      expect(integrity, where(manifest, 'tenders.integrity')).toMatch(/^sha384-/)
      // The owning domain the SDK prefixes this remote's metrics with (tender_management_tenders_*).
      expect(tenders?.ownerDomain, where(manifest, 'tenders.ownerDomain')).toBe('tender_management')
      const entry = await get('/remoteEntry.js')
      const digest = createHash('sha384').update(entry.body).digest('base64')
      expect(`sha384-${digest}`, where(entry, 'integrity')).toBe(integrity)
    })
  })

  describe('/config/runtime.json', () => {
    it('is served uncached and passes the SDK runtime-config validation', async () => {
      const r = await get('/config/runtime.json')
      expect(r.status, where(r)).toBe(200)
      expect(contentType(r), where(r, 'Content-Type')).toMatch(JSON_TYPE)
      expectNoCache(r)
      await ensureConfig()
      expect(tryGetConfig()?.auth.clientId, where(r, 'auth.clientId')).toBe('tender-web')
    })

    it.skipIf(image)('names the target environment (the deploy check: ENVIRONMENT=<target>)', async () => {
      expect(environmentSet, 'set ENVIRONMENT to the environment this deployment is (local, dev, test, staging, prod)').toBe(true)
      const r = await get('/config/runtime.json')
      const named = (json(r) as { environment?: string }).environment
      expect(named, where(r, 'runtime.json "environment"')).toBe(environment)
    })

    it.skipIf(!image)('the image ships no environment: each deployment writes its own', async () => {
      const r = await get('/config/runtime.json')
      expect((json(r) as { environment?: string }).environment, where(r, 'runtime.json "environment" in the image')).toBeUndefined()
    })
  })

  describe('the image', () => {
    it.skipIf(!image).each(['/', '/tenders'])('GET %s carries the document security headers and no server version', async (path) => {
      const r = await get(path)
      const csp = r.headers.get('content-security-policy') ?? ''
      expect(csp, where(r, 'Content-Security-Policy')).toContain("default-src 'self'")
      expect(csp, where(r, 'frame-ancestors')).toContain("frame-ancestors 'none'")
      expect(r.headers.get('x-content-type-options'), where(r, 'X-Content-Type-Options')).toBe('nosniff')
      expect(r.headers.get('x-frame-options'), where(r, 'X-Frame-Options')).toBe('DENY')
      expect(r.headers.get('referrer-policy'), where(r, 'Referrer-Policy')).toBe('strict-origin-when-cross-origin')
      expect(r.headers.get('x-robots-tag') ?? '', where(r, 'X-Robots-Tag')).toMatch(/noindex/i)
      expect(r.headers.get('server') ?? '', where(r, 'Server')).not.toMatch(/\d/)
    })

    it.skipIf(!image)('answers /healthz with ok', async () => {
      const r = await get('/healthz')
      expect(r.status, where(r)).toBe(200)
      expect(r.text.trim(), where(r)).toBe('ok')
    })
  })
})
