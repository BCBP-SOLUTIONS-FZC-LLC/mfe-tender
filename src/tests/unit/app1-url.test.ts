// The build-time logout target: PUBLIC_APP1_URL, else the local sign-in app
// (config/app1Url.ts, read by rsbuild.config.ts).
import { describe, expect, it } from 'vitest'
import { DEFAULT_APP1_URL, resolveApp1Url } from '../../../config/app1Url'

describe('resolveApp1Url', () => {
  it.each([
    [{ PUBLIC_APP1_URL: 'https://login.example.com' }, 'https://login.example.com'],
    // Docker passes unset build args as empty strings.
    [{ PUBLIC_APP1_URL: '' }, DEFAULT_APP1_URL],
    [{}, DEFAULT_APP1_URL],
  ])('%j → %s', (env, url) => {
    expect(resolveApp1Url(env)).toBe(url)
  })
})
