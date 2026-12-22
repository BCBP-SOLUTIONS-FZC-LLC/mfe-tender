// This remote's message namespace for the SDK's i18n (`useT(APP_ID)`). English is the only catalog
// so far; t() falls back to it, then to the key, for any other locale the shell negotiates.
import { registerNamespace } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { APP_ID } from '../../shared/constants/app'
import shell from './locales/en.json'
import access from './locales/en/access.json'
import activity from './locales/en/activity.json'
import clarifications from './locales/en/clarifications.json'
import decisions from './locales/en/decisions.json'
import deliverables from './locales/en/deliverables.json'
import documents from './locales/en/documents.json'
import gaps from './locales/en/gaps.json'
import intake from './locales/en/intake.json'
import keyInfo from './locales/en/keyInfo.json'
import list from './locales/en/list.json'
import llm from './locales/en/llm.json'
import overview from './locales/en/overview.json'
import risk from './locales/en/risk.json'
import runActivity from './locales/en/runActivity.json'
import stageRun from './locales/en/stageRun.json'
import stages from './locales/en/stages.json'
import submission from './locales/en/submission.json'
import ui from './locales/en/ui.json'
import workspace from './locales/en/workspace.json'

export { APP_ID }

/** Every English message: the shell chrome in locales/en.json, each screen's in locales/en/<screen>.json. */
export const EN_MESSAGES: Record<string, string> = {
  ...shell,
  ...ui,
  ...list,
  ...intake,
  ...workspace,
  ...overview,
  ...documents,
  ...keyInfo,
  ...risk,
  ...stages,
  ...stageRun,
  ...runActivity,
  ...deliverables,
  ...gaps,
  ...clarifications,
  ...decisions,
  ...submission,
  ...access,
  ...activity,
  ...llm,
}

/** Registers the catalogs with the SDK runtime (once per runtime; tests start a fresh one each). */
export function registerMessages(): void {
  registerNamespace(APP_ID, async (locale) => (locale.split('-')[0] === 'en' ? EN_MESSAGES : {}))
}

registerMessages()
