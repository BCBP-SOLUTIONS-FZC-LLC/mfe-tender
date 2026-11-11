// The real-browser suite's server (test/browser/README.md).
//
// Serves dist/ on http://127.0.0.1 with the same locations as nginx/default.conf: the document
// policy from nginx/document-headers.conf on the page and its SPA fallback, immutable /assets and
// hashed chunks, no-cache remoteEntry.js with CORS, no-cache /config/runtime.json, and 404 for
// *.map. HTTP is enough: this image's policy has no upgrade-insecure-requests.
//
// There is no fake identity provider and no second origin. This remote does not sign anyone in.
// The host's contract, this remote mounted inside web-shell, stays in web-shell's browser suite.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, sep } from 'node:path'
import type { AddressInfo } from 'node:net'

const ROOT = join(import.meta.dirname, '..', '..')
const DIST = join(ROOT, 'dist')

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

const HASHED = /^\/[0-9a-z_-]+\.[0-9a-f]{16}\.(js|css)$/
/** nginx/default.conf's SPA rule (platform-reactcommon examples/cloudfront/spa-rewrite.js). */
const DOTFILE = /\/\./
const PASS_THROUGH = /^\/(api|otel|csp-report|config|remotes)(\/|$)/
const STATIC = /\.(js|mjs|css|json|png|jpg|jpeg|gif|svg|webp|avif|ico|woff|woff2|ttf|txt|xml|webmanifest|html|htm)$/i

/** The document Content-Security-Policy, read from nginx/document-headers.conf so the suite and the image share one line. */
export function documentPolicy(): string {
  const conf = readFileSync(join(ROOT, 'nginx/document-headers.conf'), 'utf8')
  const csp = /add_header\s+Content-Security-Policy\s+"([^"]+)"/.exec(conf)?.[1]
  if (!csp?.includes("default-src 'self'")) {
    throw new Error('test/browser: nginx/document-headers.conf has no document Content-Security-Policy')
  }
  return csp
}

function documentHeaders(): Record<string, string> {
  return {
    ...SECURITY,
    'content-security-policy': documentPolicy(),
    'x-frame-options': 'DENY',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'x-robots-tag': 'noindex, nofollow',
    'cache-control': 'no-cache',
  }
}

function send(res: ServerResponse, status: number, body: Buffer | string, headers: Record<string, string>): void {
  const payload = typeof body === 'string' ? Buffer.from(body) : body
  res.writeHead(status, { ...headers, 'content-length': String(payload.length) })
  res.end(payload)
}

function notFound(res: ServerResponse): void {
  send(res, 404, 'not found\n', { ...SECURITY, 'content-type': 'text/plain; charset=utf-8' })
}

/** A file under dist/ for this URL path, or undefined when it is missing or escapes the directory. */
function readIfFile(pathname: string): Buffer | undefined {
  let rel = pathname
  try {
    rel = decodeURIComponent(pathname)
  } catch {
    return undefined
  }
  if (rel.includes('\0') || rel.split('/').includes('..')) return undefined
  rel = rel.replace(/^\/+/, '')
  const full = join(DIST, rel)
  const root = DIST.endsWith(sep) ? DIST : DIST + sep
  if (full !== DIST && !full.startsWith(root)) return undefined
  if (!existsSync(full)) return undefined
  try {
    if (!statSync(full).isFile()) return undefined
  } catch {
    return undefined
  }
  return readFileSync(full)
}

function typed(pathname: string): string {
  return TYPES[extname(pathname).toLowerCase()] ?? 'application/octet-stream'
}

function handle(req: IncomingMessage, res: ServerResponse): void {
  const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'method not allowed\n', { ...SECURITY, 'content-type': 'text/plain; charset=utf-8' })
    return
  }

  if (/\.map$/i.test(pathname)) {
    notFound(res)
    return
  }

  if (pathname === '/healthz') {
    send(res, 200, 'ok\n', { ...SECURITY, 'content-type': 'text/plain; charset=utf-8' })
    return
  }

  if (pathname === '/remoteEntry.js') {
    const body = readIfFile(pathname)
    if (!body) {
      notFound(res)
      return
    }
    send(res, 200, body, {
      ...SECURITY,
      'content-type': TYPES['.js'],
      'cache-control': 'no-cache',
      'access-control-allow-origin': '*',
      'cross-origin-resource-policy': 'cross-origin',
    })
    return
  }

  if (HASHED.test(pathname) || pathname.startsWith('/assets/')) {
    const body = readIfFile(pathname)
    if (!body) {
      notFound(res)
      return
    }
    send(res, 200, body, {
      ...SECURITY,
      'content-type': typed(pathname),
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': '*',
      'cross-origin-resource-policy': 'cross-origin',
    })
    return
  }

  if (pathname === '/config/runtime.json') {
    const body = readIfFile(pathname)
    if (!body) {
      notFound(res)
      return
    }
    send(res, 200, body, { ...SECURITY, 'content-type': TYPES['.json'], 'cache-control': 'no-cache' })
    return
  }

  // The platform's SPA rule (nginx/default.conf): dotfiles are never routes; the pass-through
  // prefixes and a path ending in a static-asset extension are the file or 404, never index.html.
  if (DOTFILE.test(pathname)) {
    notFound(res)
    return
  }
  if (PASS_THROUGH.test(pathname) || STATIC.test(pathname)) {
    const body = readIfFile(pathname)
    if (!body) {
      notFound(res)
      return
    }
    send(res, 200, body, { ...SECURITY, 'content-type': typed(pathname), 'cache-control': 'no-cache' })
    return
  }

  const requested = pathname === '/' ? '/index.html' : pathname
  const file = readIfFile(requested)
  const body = file ?? readIfFile('/index.html')
  if (!body) {
    send(res, 500, 'dist/index.html is missing\n', { ...SECURITY, 'content-type': 'text/plain; charset=utf-8' })
    return
  }
  const served = file ? requested : '/index.html'
  send(res, 200, body, { ...documentHeaders(), 'content-type': typed(served.endsWith('/') ? '/index.html' : served) })
}

/** Listens on 127.0.0.1:<ephemeral>. Fails when `npm run build` has not written dist/. */
export async function startServer(): Promise<{ app: string; close: () => Promise<void> }> {
  if (!existsSync(join(DIST, 'index.html')) || !existsSync(join(DIST, 'remoteEntry.js'))) {
    throw new Error('test/browser: dist/ has no index.html or remoteEntry.js. Run npm run build first.')
  }
  documentPolicy()
  const server = createServer(handle)
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve())
  })
  const { port } = server.address() as AddressInfo
  return {
    app: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  }
}
