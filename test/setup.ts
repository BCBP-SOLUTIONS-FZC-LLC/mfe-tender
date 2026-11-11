import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { resetTenderEdits } from '../src/infrastructure/storage/tender-edits'
import { startPlatform } from './fixtures/platform'

// findBy*/waitFor default to 1s, too short for a lazy page's first render under coverage.
configure({ asyncUtilTimeout: 10_000 })

// Files under `@vitest-environment node` (the architecture-lint proofs) have no DOM.
const dom = typeof document !== 'undefined' && typeof localStorage !== 'undefined'

// Every browser test runs against a fresh SDK runtime: signed in, with this remote's messages loaded.
beforeEach(() => {
  if (!dom) return
  startPlatform()
  resetTenderEdits()
})

afterEach(() => {
  if (!dom) return
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  resetTenderEdits()
})
