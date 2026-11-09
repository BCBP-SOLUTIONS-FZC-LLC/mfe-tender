import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { resetTenderEdits } from '../data/tenderEdits'
import { startPlatform } from './fixtures/platform'

// findBy*/waitFor default to 1s, too short for a lazy page's first render under coverage.
configure({ asyncUtilTimeout: 10_000 })

// Every test runs against a fresh SDK runtime: signed in, with this remote's messages loaded.
beforeEach(() => {
  startPlatform()
  resetTenderEdits()
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  resetTenderEdits()
})
