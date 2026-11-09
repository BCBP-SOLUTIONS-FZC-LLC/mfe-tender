// Where "Log out" goes when no shell signs the user out (standalone), fixed at build time.
// PUBLIC_APP1_URL is the name (Rsbuild's prefix for values that end up in the browser bundle).
export const DEFAULT_APP1_URL = 'http://localhost:5001'

type Env = Partial<Record<'PUBLIC_APP1_URL', string>>

export function resolveApp1Url(env: Env): string {
  return env.PUBLIC_APP1_URL || DEFAULT_APP1_URL
}
