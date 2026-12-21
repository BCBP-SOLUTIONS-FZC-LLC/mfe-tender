// @vitest-environment node
// Logs, metrics and traces leave this remote only through the platform SDK (`/logging`, `/metrics`; traces are the HTTP client's): no
// console, no second telemetry client, no hand-built trace header, no beacon. A new use of the SDK's loggers must be listed
// here, so each one is a decision.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..')
const src = join(root, 'src')
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : []))
const files = walk(src).map((f) => ({ path: relative(root, f), text: readFileSync(f, 'utf8') }))
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const FORBIDDEN: [RegExp, string][] = [
  [/\bconsole\s*\./, 'console'],
  [/@opentelemetry\//, 'an OpenTelemetry package'],
  [/prom-client|web-vitals|@sentry\/|datadog|newrelic|applicationinsights|logrocket/i, 'another telemetry client'],
  [/sendBeacon/, 'navigator.sendBeacon'],
  [/new\s+PerformanceObserver/, 'a PerformanceObserver'],
  [/['"`]traceparent['"`]|['"`]tracestate['"`]|['"`]baggage['"`]/i, 'a hand-built trace header'],
  [/['"`]x-trace-id['"`]|['"`]x-request-id['"`]/i, 'a hand-built request or trace id header'],
  [/\/v1\/(logs|traces|metrics)/, 'a direct OTLP endpoint'],
]

describe('telemetry goes through the platform SDK only', () => {
  it.each(FORBIDDEN)('src/ has no %s (%s)', (pattern, what) => {
    const hits = files.filter((f) => pattern.test(code(f.text))).map((f) => f.path)
    expect(hits, what).toEqual([])
  })

  it('imports the logger, meter and tracer only from the SDK subpaths', () => {
    const bad = files.flatMap((f) =>
      [...f.text.matchAll(/import\s*\{[^}]*\b(getLogger|getServiceMeter|getTracer|withSpan)\b[^}]*\}\s*from\s*'([^']+)'/g)]
        .filter((m) => !/^@bcbp-solutions-fzc-llc\/frontend-sdk\/(logging|metrics)$/.test(m[2]!))
        .map((m) => `${f.path}: ${m[1]} from ${m[2]}`),
    )
    expect(bad).toEqual([])
  })

  it('does not import the SDK\'s /tracing subpath, which the shell does not share', () => {
    expect(files.filter((f) => /frontend-sdk\/tracing/.test(f.text)).map((f) => f.path)).toEqual([])
  })

  it('logs, meters and spans are created in the files that own them', () => {
    const uses = (name: RegExp) => files.filter((f) => name.test(code(f.text))).map((f) => f.path).sort()
    expect(uses(/\bgetLogger\s*\(/)).toEqual([
      'src/app/bootstrap/standalone.ts',
      'src/infrastructure/telemetry/metrics.ts',
      'src/infrastructure/telemetry/observed-llm.ts',
      'src/presentation/features/tender/useTenderData.ts',
    ])
    expect(uses(/\bgetServiceMeter\s*\(/)).toEqual(['src/infrastructure/telemetry/metrics.ts'])
    // web-shell shares no /tracing: a remote that imports it fails to load (test/integration/remote-entry.test.tsx).
    expect(uses(/\b(withSpan|getTracer)\s*\(/)).toEqual([])
  })
})
