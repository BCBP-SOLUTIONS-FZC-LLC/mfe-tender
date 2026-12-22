import type { DegradationMarker, EligibilityState, EvidenceTier, GenerationState } from '../entities/llm'

/**
 * Evidence tiers and how they combine (LLM spec §2.3). The tier is advisory: it is shown before the content and
 * never withholds it, so nothing here decides whether a control is enabled.
 */

const ORDER: readonly EvidenceTier[] = ['NOT_COMPUTED', 'INSUFFICIENT', 'PARTIAL', 'SUPPORTED']

/** A tier from a wire or stored value. Anything unknown is `NOT_COMPUTED` ("Not graded"), never a green one. */
export function parseTier(value: unknown): EvidenceTier {
  return ORDER.find((t) => t === value) ?? 'NOT_COMPUTED'
}

export type TierSource = { title: string; tier: EvidenceTier }

/**
 * The roll-up of a document or Deliverable: the lowest section tier, and any `NOT_COMPUTED` section makes the whole
 * `NOT_COMPUTED` (AOB-2). `from` names the section that produced it, so the screen can say "lowest: 3.2 Method statement".
 * Nothing to roll up is "Not graded", with no section to name.
 */
export function rollUpTier(sections: readonly TierSource[]): { tier: EvidenceTier; from?: string } {
  const notGraded = sections.find((s) => s.tier === 'NOT_COMPUTED')
  if (notGraded) return { tier: 'NOT_COMPUTED', from: notGraded.title }
  let lowest: TierSource | undefined
  for (const s of sections) if (!lowest || ORDER.indexOf(s.tier) < ORDER.indexOf(lowest.tier)) lowest = s
  return lowest ? { tier: lowest.tier, from: lowest.title } : { tier: 'NOT_COMPUTED' }
}

/** The closed set of sentences for a degradation marker (§2.3). Free-text `reason` only matters for `truncated`. */
export type MarkerNotice =
  | 'lexical_only'
  | 'dense_only'
  | 'fused_order'
  | 'raw_query'
  | 'raw_instruction'
  | 'platform_default'
  | 'truncated'
  | 'other'

export function markerNotice(marker: DegradationMarker): MarkerNotice {
  const { stage, fallback, reason } = marker
  if ((stage === 'embed' || stage === 'dense_search') && fallback === 'lexical_only') return 'lexical_only'
  if (stage === 'lexical_search' && fallback === 'dense_only') return 'dense_only'
  if (stage === 'rerank' && fallback === 'fused_order') return 'fused_order'
  if (stage === 'refine' && fallback === 'raw_query') return 'raw_query'
  if (stage === 'refine_instruction' && fallback === 'raw_instruction') return 'raw_instruction'
  if (stage === 'pack' && fallback === 'platform_default') return 'platform_default'
  if (stage === 'draft' && fallback === 'text_as_received' && reason === 'truncated') return 'truncated'
  return 'other'
}

/** The text "Copy details" carries for markers: the stage and reason the notice does not show. */
export function markerDetails(markers: readonly DegradationMarker[]): string {
  return markers.map((m) => [m.stage, m.fallback, m.reason].filter(Boolean).join(' / ')).join('; ')
}

/** What the quality notice shows: one sentence per marker, and the raw codes "Copy details" carries. */
export function describeMarkers(markers: readonly DegradationMarker[]): { notices: MarkerNotice[]; details: string } {
  return { notices: markers.map(markerNotice), details: markerDetails(markers) }
}

/** "Generate whole Deliverable" needs `GENERATABLE`: hidden for a partly generatable or a not generatable Deliverable. */
/** How long a started run is shown as "in progress" with no word back (live events are LLM-FE-Q14): a generation takes minutes. */
export const LIVE_RUN_WINDOW_MS = 6 * 3_600_000

/** Whether a Deliverable's recorded run is still to be treated as running. One with no start time is (a fixture's). */
export function isRunLive(run: { startedAt?: number } | undefined, now: number): boolean {
  if (!run) return false
  return run.startedAt === undefined || now - run.startedAt < LIVE_RUN_WINDOW_MS
}

export function canGenerateWhole(state: EligibilityState): boolean {
  return state === 'GENERATABLE'
}

/** A generation state R&G reports; anything unknown shows as `pending`, never as done. */
export function parseGenerationState(value: unknown): GenerationState {
  const states: readonly GenerationState[] = ['pending', 'generating', 'complete', 'gap', 'failed']
  return states.find((s) => s === value) ?? 'pending'
}
