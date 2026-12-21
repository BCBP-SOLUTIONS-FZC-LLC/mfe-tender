// The shared LLM components Tender's screens need (LLM spec §7): the evidence badge (7.1), the source list (7.4),
// the quality notice (7.5), the eligibility notice (7.6) and the gap report list (7.12). They live in mfe-drafting
// first; until a shared package exists this remote carries the few it uses (LLD §15 item 29).
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import type { Eligibility, EvidenceTier, GapReport } from '../../domain/entities/llm'
import type { MarkerNotice } from '../../domain/rules/evidence-rules'
import { APP_ID } from '../../shared/constants/app'
import { Badge } from './ui'

const TONE = { SUPPORTED: 'green', PARTIAL: 'amber', INSUFFICIENT: 'red', NOT_COMPUTED: 'neutral' } as const

/** Four states only. The text label is always there, so colour is never the only signal; unknown is "Not graded". */
export function TierBadge({ tier, lowest }: { tier: EvidenceTier; lowest?: string }) {
  const t = useT(APP_ID)
  const label =
    tier === 'SUPPORTED' ? t('llm.tierSupported') : tier === 'PARTIAL' ? t('llm.tierPartial') : tier === 'INSUFFICIENT' ? t('llm.tierInsufficient') : t('llm.tierNotGraded')
  return <Badge tone={TONE[tier]}>{lowest ? t('llm.tierLowest', { tier: label, section: lowest }) : label}</Badge>
}

function markerText(notice: MarkerNotice, t: (key: string) => string): string {
  switch (notice) {
    case 'lexical_only':
      return t('llm.markerLexicalOnly')
    case 'dense_only':
      return t('llm.markerDenseOnly')
    case 'fused_order':
      return t('llm.markerFusedOrder')
    case 'raw_query':
      return t('llm.markerRawQuery')
    case 'raw_instruction':
      return t('llm.markerRawInstruction')
    case 'platform_default':
      return t('llm.markerPlatformDefault')
    case 'truncated':
      return t('llm.markerTruncated')
    default:
      return t('llm.markerOther')
  }
}

/** One line "Ran with reduced quality", with each marker's sentence and the raw codes under Details. */
export function QualityNotice({ notices, details }: { notices: readonly MarkerNotice[]; details: string }) {
  const t = useT(APP_ID)
  return (
    <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <p className="m-0 font-medium">{t('llm.reduced')}</p>
      <details className="mt-1">
        <summary className="cursor-pointer text-xs">{t('llm.reducedDetails')}</summary>
        <ul className="m-0 mt-1 list-disc ps-5 text-xs">
          {notices.map((notice, i) => (
            <li key={`${notice}-${i}`}>{markerText(notice, t)}</li>
          ))}
        </ul>
        <p className="m-0 mt-1 text-xs text-amber-900">{details}</p>
      </details>
    </div>
  )
}

/** Shown only when the request was clamped to assisted mode. */
export function EligibilityNotice({ eligibility }: { eligibility: Eligibility }) {
  const t = useT(APP_ID)
  if (!eligibility.clamped) return null
  return (
    <p role="status" className="m-0 text-xs text-aura-muted">
      {eligibility.clampReason ? t('llm.eligibilityClamped', { reason: eligibility.clampReason }) : t('llm.eligibilityClampedNoReason')}
    </p>
  )
}

/** R-7's report in plain words: roles from the Domain Profile's labels, entity types, empty collections, the blocking flag. */
export function GapReportList({ report }: { report: GapReport }) {
  const t = useT(APP_ID)
  return (
    <ul className="m-0 list-disc space-y-0.5 ps-5 text-sm">
      {report.missingRoles.length ? <li>{t('llm.gapMissingRoles', { roles: report.missingRoles.join(', ') })}</li> : null}
      {report.unresolvedEntities.length ? <li>{t('llm.gapEntities', { entities: report.unresolvedEntities.join(', ') })}</li> : null}
      {report.emptyCollections.map((name) => (
        <li key={name}>{t('llm.gapEmptyCollection', { name })}</li>
      ))}
      <li className="list-none ms-[-1.25rem]">
        <Badge tone={report.blocking ? 'red' : 'neutral'}>{report.blocking ? t('llm.gapBlocking') : t('llm.gapNotBlocking')}</Badge>
      </li>
    </ul>
  )
}

export type Source = { document: string; version?: string; page?: number; clause?: string; excerpt?: string }

/** Where a value came from: the document and version, the page and clause, the excerpt. Never a bare chunk id. */
export function SourceList({ sources }: { sources: readonly Source[] }) {
  const t = useT(APP_ID)
  if (sources.length === 0) return <p className="m-0 text-xs text-aura-muted">{t('llm.sourceNone')}</p>
  return (
    <ul className="m-0 space-y-2 p-0 list-none text-xs" aria-label={t('llm.sourceList')}>
      {sources.map((s, i) => (
        <li key={`${s.document}-${i}`} className="rounded-lg border border-aura-border bg-aura-canvas p-2">
          <p className="m-0 font-semibold">{t('llm.sourceDocument', { document: s.document, version: s.version ?? '' }).trim()}</p>
          {s.page !== undefined && s.clause ? <p className="m-0 mt-0.5 text-aura-muted">{t('llm.sourceLocation', { page: s.page, clause: s.clause })}</p> : null}
          {s.excerpt ? <p className="m-0 mt-1">{t('llm.sourceExcerpt', { excerpt: s.excerpt })}</p> : null}
        </li>
      ))}
    </ul>
  )
}
