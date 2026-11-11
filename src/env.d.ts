interface ImportMetaEnv {
  /** True on the dev server, false in a build (Rsbuild); the standalone page's fallback environment. */
  readonly DEV: boolean
  /** Standalone only: the page identity's build version (BUILD_VERSION at build time). */
  readonly BUILD_VERSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.css'
declare module '*.png' {
  const url: string
  export default url
}

declare module 'daisyui/theme/object.js' {
  const themes: Record<string, Record<string, string>>
  export default themes
}
