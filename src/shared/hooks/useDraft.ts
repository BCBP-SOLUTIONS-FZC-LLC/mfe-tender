import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import { useBeforeAuthRedirect } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { APP_ID } from '../constants/app'

const drafts = () => storage(APP_ID, { area: 'session' })

/**
 * useState for a form field that survives an SDK-started redirect (sign-in, step-up MFA, reload
 * after a deploy). The value is written to session storage only just before the redirect and is
 * removed again once it has been restored, so a draft is never shown twice.
 */
export function useDraft<T extends string = string>(key: string, initial: NoInfer<T>) {
  const { tenderId } = useParams()
  const draftKey = tenderId ? `draft.${tenderId}.${key}` : `draft.${key}`
  const [value, setValue] = useState<T>(() => {
    const saved = drafts().get<T>(draftKey)
    if (saved === undefined) return initial
    drafts().remove(draftKey)
    return saved
  })

  useBeforeAuthRedirect(() => {
    drafts().set(draftKey, value === initial ? undefined : value)
  })

  return [value, setValue] as const
}
