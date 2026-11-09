interface ImportMetaEnv {
  /** Standalone only: where "Log out" goes when no shell passes onLogout (config/app1Url.ts). */
  readonly PUBLIC_APP1_URL?: string
  /** Standalone only: the page identity's environment (local, dev, test, staging, prod); rsbuild.config.ts. */
  readonly PLATFORM_ENVIRONMENT?: string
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
