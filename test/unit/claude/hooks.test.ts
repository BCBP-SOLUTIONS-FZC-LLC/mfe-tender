// @vitest-environment node
// The Claude Code hooks and helper scripts in .claude/ (.claude/operations.md § Claude Code Settings and
// Hooks), as platform-reactcommon's scripts/lib/claude-hooks.test.ts proves its own: each guard is run as
// Claude Code runs it (the tool input as JSON on stdin, CLAUDE_PROJECT_DIR set) and must block (exit 2, a
// reason on stderr) or allow (exit 0). Needs bash and jq, as the hooks do.
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { releaseChangelog } from '../../../.claude/skills/release/release-changelog.mjs'

const ROOT = resolve(__dirname, '../../..')
const FRONTEND = dirname(ROOT)
const XPERT = dirname(FRONTEND)

function hook(name: string, toolInput: Record<string, unknown>) {
  const r = spawnSync('bash', [join(ROOT, '.claude/hooks', name)], {
    input: JSON.stringify({ tool_input: toolInput }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT },
    encoding: 'utf8',
  })
  return { code: r.status, stderr: r.stderr }
}

const edit = (file_path: string) => hook('guard-generated.sh', { file_path })
const bash = (name: string, command: string) => hook(name, { command })

describe('guard-generated.sh', () => {
  it.each([
    ['src/App.tsx'],
    ['test/unit/claude/hooks.test.ts'],
    ['CHANGELOG.md'],
    ['.claude/CLAUDE.md'],
  ])('allows %s', (rel) => {
    expect(edit(join(ROOT, rel)).code).toBe(0)
  })

  it.each([
    ['package-lock.json', 'written by npm'],
    ['dist/remoteEntry.js', 'build or test output'],
    ['coverage/coverage-summary.json', 'build or test output'],
    ['test-results/browser.log', 'build or test output'],
    ['.env', 'local, untracked config'],
    ['docker.local.env', 'local, untracked config'],
  ])('blocks %s', (rel, reason) => {
    const r = edit(join(ROOT, rel))
    expect(r.code).toBe(2)
    expect(r.stderr).toContain(reason)
  })

  it.each([
    [join(FRONTEND, 'web-shell/src/platform/permissions.ts')],
    [join(FRONTEND, 'mfe-dashboard/.dependency-cruiser.cjs')],
    [join(FRONTEND, 'mfe-dashboard/README.md')],
    [join(XPERT, 'IAM/iam-org-membership/main.go')],
    [join(dirname(XPERT), 'XPertSharedLib/react/platform-reactcommon/package.json')],
  ])('blocks a sibling repository: %s', (file) => {
    const r = edit(file)
    expect(r.code).toBe(2)
    expect(r.stderr).toContain('sibling repository')
  })

  it('allows a cross-team ask written directly in the frontend folder', () => {
    expect(edit(join(FRONTEND, 'tender-asks-for-sdk.md')).code).toBe(0)
  })

  it('ignores files elsewhere (scratch space) and calls without a path', () => {
    expect(edit('/tmp/scratch/notes.ts').code).toBe(0)
    expect(hook('guard-generated.sh', {}).code).toBe(0)
  })
})

describe('guard-secrets.sh', () => {
  it.each([
    ['gh auth token', 'prints a token'],
    ['gh auth token | pbcopy', 'prints a token'],
    ['echo $NODE_AUTH_TOKEN', 'printing a token variable'],
    ['printf "%s" "${GH_TOKEN}"', 'printing a token variable'],
    ['printenv', 'printing the environment'],
    ['printenv NODE_AUTH_TOKEN', 'printing the environment'],
    ['env | grep TOKEN', 'printing the environment'],
    ['cat .env', 'local credentials'],
    ['npm ci && tail docker.local.env', 'local credentials'],
  ])('blocks %j', (command, reason) => {
    const r = bash('guard-secrets.sh', command)
    expect(r.code).toBe(2)
    expect(r.stderr).toContain(reason)
  })

  it.each([
    ['export NODE_AUTH_TOKEN="$(gh auth token)" && npm ci'],
    ['docker build --secret id=npm_token,env=NODE_AUTH_TOKEN -t mfe-tender:dev .'],
    ['grep -n "gh auth token" .claude/operations.md'],
    ['npm run test:ci'],
    ['cat .npmrc'],
  ])('allows %j', (command) => {
    expect(bash('guard-secrets.sh', command).code).toBe(0)
  })
})

describe('guard-release-tag.sh', () => {
  it.each([['git push --tags'], ['git push origin --follow-tags'], ['git push --mirror origin']])('refuses pushing every tag: %j', (command) => {
    const r = bash('guard-release-tag.sh', command)
    expect(r.code).toBe(2)
    expect(r.stderr).toContain('push a release tag by name')
  })

  it('refuses a tag whose package.json version differs (checked before CI)', () => {
    const r = bash('guard-release-tag.sh', 'git tag -a v9.9.9 -m v9.9.9')
    expect(r.code).toBe(2)
    expect(r.stderr).toContain('package.json version is')
    expect(r.stderr).toContain('not 9.9.9')
  })

  it('finds the CHANGELOG section of the current version, however long the file (no SIGPIPE under pipefail)', async () => {
    const { readFileSync } = await import('node:fs')
    const version = (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }).version
    const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8')
    if (!changelog.includes(`## [${version}] - `)) return // between releases: nothing cut for this version yet
    const r = bash('guard-release-tag.sh', `git tag -a v${version} -m v${version}`)
    // It may still stop later (not on origin/main, CI), but never because the section is "missing".
    expect(r.stderr).not.toContain('CHANGELOG.md has no')
    expect(r.stderr).not.toContain('package.json version is')
  })

  it.each([
    ['git tag -l'],
    ['git tag --list "v*"'],
    ['git tag -d v9.9.9'],
    ['git push origin --delete v9.9.9'],
    ['git push origin release/v9.9.9'],
    ['git push origin v9.9.9'],
    ['git status'],
  ])('allows %j (listing, deleting, branches, a tag that does not exist yet)', (command) => {
    expect(bash('guard-release-tag.sh', command).code).toBe(0)
  })
})

describe('release-changelog.mjs', () => {
  const changelog = [
    '# Changelog',
    '',
    'Intro.',
    '',
    '## [Unreleased]',
    '',
    '### Added (2026-11-11 — a thing)',
    '',
    '- **A thing.**',
    '',
    '### Known gaps',
    '',
    '- **A gap.**',
    '',
    '### Current architecture notes',
    '',
    '- A note.',
    '',
  ].join('\n')

  it('moves [Unreleased] into the version and keeps Known gaps and the notes under a new [Unreleased]', () => {
    const out = releaseChangelog(changelog, '0.1.0', '2026-11-12')
    const unreleased = out.slice(out.indexOf('## [Unreleased]'), out.indexOf('## [0.1.0] - 2026-11-12'))
    const released = out.slice(out.indexOf('## [0.1.0] - 2026-11-12'))
    expect(out.startsWith('# Changelog\n\nIntro.\n\n## [Unreleased]\n')).toBe(true)
    expect(unreleased).toContain('### Known gaps\n\n- **A gap.**')
    expect(unreleased).toContain('### Current architecture notes\n\n- A note.')
    expect(unreleased).not.toContain('A thing')
    expect(released).toContain('### Added (2026-11-11 — a thing)')
    expect(released).toContain('### Known gaps')
  })

  it('leaves older releases where they are', () => {
    const once = releaseChangelog(changelog, '0.1.0', '2026-11-12')
    const withChange = once.replace('## [Unreleased]\n', '## [Unreleased]\n\n### Fixed (2026-11-13 — b)\n\n- **B.**\n')
    const twice = releaseChangelog(withChange, '0.1.1', '2026-11-13')
    expect(twice.indexOf('## [0.1.1] - 2026-11-13')).toBeLessThan(twice.indexOf('## [0.1.0] - 2026-11-12'))
    expect(twice.slice(twice.indexOf('## [0.1.0]'))).toContain('A thing')
    expect(twice.slice(twice.indexOf('## [0.1.1]'), twice.indexOf('## [0.1.0]'))).toContain('**B.**')
  })

  it.each([
    ['v0.1.0', '2026-11-12', 'not a version'],
    ['0.1.0', '12/11/2026', 'not a date'],
  ])('refuses %s %s', (version, date, message) => {
    expect(() => releaseChangelog(changelog, version, date)).toThrow(message)
  })

  it('refuses an existing version, an empty [Unreleased] and a file without one', () => {
    const once = releaseChangelog(changelog, '0.1.0', '2026-11-12')
    expect(() => releaseChangelog(once, '0.1.0', '2026-11-13')).toThrow('already has a [0.1.0] section')
    expect(() => releaseChangelog('# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-11-12\n', '0.2.0', '2026-11-13')).toThrow('empty')
    expect(() => releaseChangelog('# Changelog\n', '0.1.0', '2026-11-12')).toThrow('no "## [Unreleased]"')
  })

  it('accepts the real CHANGELOG.md (without writing it)', async () => {
    const { readFileSync } = await import('node:fs')
    const text = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8')
    // The next patch after the newest released section (0.1.0 before the first release): a fixed
    // version would already be cut once that release exists, and the script rightly refuses it.
    const latest = /^## \[(\d+)\.(\d+)\.(\d+)\]/m.exec(text)
    const next = latest ? `${latest[1]}.${latest[2]}.${Number(latest[3]) + 1}` : '0.1.0'
    const out = releaseChangelog(text, next, '2099-01-01')
    expect(out).toMatch(/## \[Unreleased\]\n\n### Known gaps\n/)
    expect(out).toContain(`## [${next}] - 2099-01-01\n`)
  })
})
