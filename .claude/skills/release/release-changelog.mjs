#!/usr/bin/env node
// The CHANGELOG step of a release PR (VERSIONING.md, "Maintainer release process", step 2): everything under
// `## [Unreleased]` moves into a new `## [X.Y.Z] - YYYY-MM-DD` section, and a new `## [Unreleased]` above it
// keeps a copy of `### Known gaps` and `### Current architecture notes` (they say what is true now, so they
// stay current after the release as well as being recorded in it).
//   node .claude/skills/release/release-changelog.mjs <version> [date] [file]
// version without the v (0.1.0, 1.1.0-rc.1); date defaults to today (UTC); file defaults to CHANGELOG.md.
// Refuses an empty [Unreleased] or a version that already has a section. Tested by test/unit/claude/hooks.test.ts.
import { readFileSync, writeFileSync } from 'node:fs'

/** Headings that describe the present and are carried into the new [Unreleased]. */
const CARRIED = ['### Known gaps', '### Current architecture notes']

export function releaseChangelog(text, version, date) {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`not a version: ${version}`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`not a date: ${date}`)
  if (text.includes(`## [${version}]`)) throw new Error(`CHANGELOG already has a [${version}] section`)
  const head = '## [Unreleased]\n'
  const at = text.indexOf(head)
  if (at < 0) throw new Error('no "## [Unreleased]" section')
  const next = text.indexOf('\n## [', at + head.length)
  const end = next < 0 ? text.length : next + 1
  const body = text.slice(at + head.length, end)
  if (body.trim() === '') throw new Error('[Unreleased] is empty: nothing to release')

  // The carried sections: each runs from its heading to the next ### heading or the end of [Unreleased].
  const carried = CARRIED.flatMap((heading) => {
    const start = body.indexOf(`${heading}\n`)
    if (start < 0) return []
    const after = body.indexOf('\n### ', start + heading.length)
    return [body.slice(start, after < 0 ? body.length : after + 1).trimEnd()]
  })
  const unreleased = carried.length > 0 ? `${head}\n${carried.join('\n\n')}\n\n` : `${head}\n`
  const released = `## [${version}] - ${date}\n${body.endsWith('\n') ? body : `${body}\n`}`
  return `${text.slice(0, at)}${unreleased}${released}${text.slice(end)}`
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [version, date = new Date().toISOString().slice(0, 10), file = 'CHANGELOG.md'] = process.argv.slice(2)
  if (!version) {
    console.error('usage: release-changelog.mjs <version> [date] [file]')
    process.exit(1)
  }
  writeFileSync(file, releaseChangelog(readFileSync(file, 'utf8'), version, date))
  console.log(`${file}: [Unreleased] → [${version}] - ${date}`)
}
