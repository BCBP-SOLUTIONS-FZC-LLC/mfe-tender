import type { StepUpAction } from '../../../domain/events/tender-events'

/** What AccessPage hands each grants panel: the step-up gate and the page's message line. */
export type GrantsPanelProps = {
  tenderId: string
  /** False (and re-authentication starts) when the sign-in is too old for an access change. */
  freshLogin: (action: StepUpAction) => boolean
  notify: (message: string) => void
}
