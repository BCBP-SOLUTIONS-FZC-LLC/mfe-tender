import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useHref, useLocation } from 'react-router-dom'
import { tryGetConfig } from '@bcbp-solutions-fzc-llc/frontend-sdk/config'
import { setLocale } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { MFEErrorBoundary, useCurrentUser, useLocale, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { BrandLogo } from '../../presentation/components/BrandLogo'
import { APP_ID } from '../../shared/constants/app'
import { useDismiss } from '../../shared/hooks/useDismiss'
import {
  IconChevronDown,
  IconGlobe,
  IconHome,
  IconPowerSimple,
  IconSearch,
  IconSidebar,
  IconThemeMode,
  IconInbox,
  IconList,
  IconTenders,
  IconUser,
  IconUsers,
} from '../../presentation/components/NavIcons'
import { ThemePicker } from '../../presentation/components/ThemePicker'
import type { AppThemeId } from '../../shared/ui/theme/daisyThemes'
import { auraModeFromAppTheme } from '../../shared/ui/theme/daisyThemes'
import {
  saveAppTheme,
  showAppTheme,
  dashBorderClass,
  dashHeaderClass,
  dashShellClass,
  dashSidebarClass,
  dashSurfaceClass,
  logoThemeFromAppTheme,
  readStoredAppTheme,
  toggleThemeMode,
  type ThemeMode,
} from '../../shared/ui/theme/themeMode'
import type { AppShellOutletContext } from './appShellContext'

type AppShellLayoutProps = {
  userLabel?: string
  onLogout?: () => void
}

function userInitials(name: string) {
  const parts = name.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean)
  return (parts[0]?.[0] ?? 'U').toUpperCase() + (parts[1]?.[0] ?? parts[0]?.[1] ?? '').toUpperCase()
}

function formatDisplayName(name: string) {
  const local = name.split('@')[0] ?? name
  const parts = local.split(/[._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0]!.toUpperCase()}${parts[0]!.slice(1)} ${parts[1]![0]!.toUpperCase()}.`
  }
  return local
}

function navLinkClass({ isActive }: { isActive: boolean }) {
  return `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors ${
    isActive
      ? 'bg-aura-primary-soft text-[color:var(--aura-primary-on-soft)]'
      : 'text-aura-muted hover:bg-aura-hover hover:text-aura-text'
  }`
}

function subNavLinkClass({ isActive }: { isActive: boolean }) {
  return `flex items-center gap-2.5 px-3 py-2 text-sm font-medium no-underline transition-colors ms-4 border-s border-aura-border ps-3 ${
    isActive ? 'text-[color:var(--aura-primary-ink)]' : 'text-aura-muted hover:text-aura-text'
  }`
}

/**
 * A link to another app's route under the same workspace (the dashboard's, say). A full page load
 * hands it to the shell; this remote's router only knows /tenders and would send it back there.
 */
function ShellLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={useHref(to)} className={navLinkClass({ isActive: false })}>
      {children}
    </a>
  )
}

function UserMenuItem({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: ReactNode
  label: string
  hint?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-start text-sm text-aura-text hover:bg-aura-hover"
    >
      <span className="text-aura-muted">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      {hint ? <span className="text-xs text-aura-muted">{hint}</span> : null}
    </button>
  )
}

function languageChoices(current: string): readonly string[] {
  const supported = tryGetConfig()?.i18n.supportedLocales
  const list = supported && supported.length > 0 ? [...supported] : [current]
  return list.includes(current) ? list : [current, ...list]
}

/**
 * Logout without a shell (standalone): to the runtime config's auth.signInUrl, which each environment's
 * /config/runtime.json names (build once, deploy everywhere: nothing environment-specific is compiled
 * in). Without one, the page reloads at its root. A full navigation: the sign-in page is another app.
 */
export function defaultLogout() {
  window.location.assign(tryGetConfig()?.auth.signInUrl?.replace(/\/$/, '') || '/')
}

export default function AppShellLayout({
  userLabel: userLabelProp,
  onLogout = defaultLogout,
}: AppShellLayoutProps) {
  const t = useT(APP_ID)
  const sessionUser = useCurrentUser()
  const userLabel = userLabelProp ?? sessionUser?.email ?? sessionUser?.name ?? t('user.default')
  const { locale } = useLocale()
  const languageKey = `language.${locale}`
  const languageName = t(languageKey) === languageKey ? locale : t(languageKey)
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [accountDialog, setAccountDialog] = useState<'profile' | 'language' | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => readStoredAppTheme())
  const [themePickerOpen, setThemePickerOpen] = useState(false)
  const userMenuPanelRef = useRef<HTMLDivElement>(null)
  const accountDialogRef = useRef<HTMLDivElement>(null)
  const themeMode: ThemeMode = auraModeFromAppTheme(appTheme)

  const isUserManagement = location.pathname.includes('/user-management')
  const isTenders = location.pathname.includes('/tenders')
  const [tendersMenuOpen, setTendersMenuOpen] = useState(isTenders)
  const [seenTenders, setSeenTenders] = useState(isTenders)
  if (isTenders !== seenTenders) {
    setSeenTenders(isTenders)
    if (isTenders) setTendersMenuOpen(true)
  }

  // Show the theme on the page; store it only when the user picks one (chooseTheme), so a mount
  // writes nothing.
  useEffect(() => {
    showAppTheme(appTheme)
  }, [appTheme])

  const chooseTheme = useCallback((themeId: AppThemeId) => {
    setAppTheme(themeId)
    saveAppTheme(themeId)
  }, [])

  const closeUserMenu = useCallback(() => setUserMenuOpen(false), [])
  const closeAccountDialog = useCallback(() => setAccountDialog(null), [])
  // The user menu: first item focused on open, arrows, Home/End, Escape (focus back on the trigger).
  useDismiss(userMenuOpen, closeUserMenu, { panelRef: userMenuPanelRef, trigger: '[data-user-menu-trigger]', menu: true })
  // The profile and language dialogs it opens: outside press or Escape closes them.
  useDismiss(accountDialog !== null, closeAccountDialog, { panelRef: accountDialogRef, trigger: '[data-user-menu-trigger]' })

  function toggleUserMenu() {
    setUserMenuOpen((open) => !open)
  }

  const profileMenu = userMenuOpen ? (
    <div
      ref={userMenuPanelRef}
      role="menu"
      className={`absolute end-0 top-[calc(100%+0.35rem)] z-50 min-w-[14.5rem] rounded-xl border py-1 shadow-lg ${dashBorderClass} ${dashSurfaceClass}`}
    >
      <UserMenuItem
        icon={<IconUser className="h-4 w-4" />}
        label={t('userMenu.profile')}
        onClick={() => {
          setUserMenuOpen(false)
          setAccountDialog('profile')
        }}
      />
      <UserMenuItem
        icon={<IconGlobe className="h-4 w-4" />}
        label={t('userMenu.language')}
        hint={languageName}
        onClick={() => {
          setUserMenuOpen(false)
          setAccountDialog('language')
        }}
      />
      <UserMenuItem
        icon={<IconThemeMode className="h-4 w-4" />}
        label={t('userMenu.themeMode')}
        hint={themeMode === 'dark' ? t('userMenu.themeDark') : t('userMenu.themeLight')}
        onClick={() => {
          chooseTheme(toggleThemeMode(themeMode))
        }}
      />
      <div className={`my-1 border-t ${dashBorderClass}`} role="separator" />
      <UserMenuItem
        icon={<IconPowerSimple className="h-4 w-4" />}
        label={t('userMenu.logout')}
        onClick={() => {
          setUserMenuOpen(false)
          onLogout()
        }}
      />
    </div>
  ) : null

  const outletContext: AppShellOutletContext = { search }

  return (
    <div className={`min-h-dvh font-sans ${dashShellClass}`}>
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-[17.5rem] flex-col transition-transform duration-200 ease-out ${dashSidebarClass} ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full pointer-events-none'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <div className="flex justify-center px-4 pb-4 pt-5">
          <BrandLogo variant="main" theme={logoThemeFromAppTheme(appTheme)} className="!mix-blend-normal" />
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pt-3">
          <p className="px-2 pb-1 text-[0.65rem] font-semibold uppercase tracking-wider text-aura-muted">
            {t('nav.menu')}
          </p>
          <div className="space-y-1">
            <ShellLink to="/dashboard">
              <IconHome className="h-[1.125rem] w-[1.125rem]" />
              {t('nav.dashboard')}
            </ShellLink>
            <div>
              <button
                type="button"
                onClick={() => setTendersMenuOpen((open) => !open)}
                className={`${navLinkClass({ isActive: isTenders })} w-full`}
                aria-expanded={tendersMenuOpen}
                aria-controls="tenders-submenu"
              >
                <IconTenders className="h-[1.125rem] w-[1.125rem]" />
                <span className="flex-1 text-start">{t('nav.tenders')}</span>
                <IconChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${tendersMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {tendersMenuOpen ? (
                <div id="tenders-submenu" className="mt-1 space-y-1">
                  <NavLink to="/tenders" end className={subNavLinkClass}>
                    <IconList className="h-[1.125rem] w-[1.125rem]" />
                    {t('nav.allTenders')}
                  </NavLink>
                  <NavLink to="/tenders/intake" className={subNavLinkClass}>
                    <IconInbox className="h-[1.125rem] w-[1.125rem]" />
                    {t('nav.intake')}
                  </NavLink>
                </div>
              ) : null}
            </div>
            <ShellLink to="/dashboard/user-management">
              <IconUsers className="h-[1.125rem] w-[1.125rem]" />
              {t('nav.userManagement')}
            </ShellLink>
          </div>
        </nav>
        <button
          type="button"
          onClick={() => onLogout()}
          className="mx-3 mb-5 mt-2 flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-aura-muted hover:bg-aura-hover hover:text-aura-text"
        >
          <IconPowerSimple />
          {t('nav.logout')}
        </button>
      </aside>

      <div
        className={`flex min-h-dvh min-w-0 flex-col transition-[padding] duration-200 ease-out ${
          sidebarOpen ? 'ps-[17.5rem]' : 'ps-0'
        }`}
      >
        <header
          className={`sticky top-0 z-30 flex flex-wrap items-center gap-2 px-4 py-2.5 md:gap-3 md:px-5 ${dashHeaderClass}`}
        >
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            className="inline-flex cursor-pointer rounded-lg p-2 text-aura-muted hover:bg-aura-hover"
            aria-label={sidebarOpen ? t('header.hideSidebar') : t('header.showSidebar')}
            aria-expanded={sidebarOpen}
          >
            <IconSidebar />
          </button>

          <div className="relative min-w-[12rem] flex-1 md:max-w-xl">
            <IconSearch className="pointer-events-none absolute start-3.5 top-1/2 h-[1.125rem] w-[1.125rem] -translate-y-1/2 text-aura-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isUserManagement
                  ? t('header.searchUsers')
                  : isTenders
                    ? t('header.searchTenders')
                    : t('header.searchTickets')
              }
              className="w-full rounded-full border border-aura-border bg-aura-canvas py-2.5 ps-10 pe-4 text-sm text-aura-text outline-none ring-1 ring-transparent focus:border-aura-primary/40 focus:bg-aura-surface focus:ring-aura-primary/25"
              aria-label={t('header.searchAria')}
            />
          </div>

          <div className="ms-auto flex flex-wrap items-center gap-1 sm:gap-2">
            <ThemePicker
              activeThemeId={appTheme}
              open={themePickerOpen}
              onOpenChange={setThemePickerOpen}
              onSelect={chooseTheme}
            />
            <div className="relative">
              <button
                type="button"
                data-user-menu-trigger
                onClick={toggleUserMenu}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg py-1 ps-1 pe-2 ${dashBorderClass}`}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-aura-primary text-xs font-bold text-white">
                  {userInitials(userLabel)}
                </span>
                <span className="hidden text-sm font-medium text-aura-text sm:inline">
                  {formatDisplayName(userLabel)}
                </span>
                <IconChevronDown className="h-4 w-4 text-aura-muted" />
              </button>
              {profileMenu}
              {accountDialog ? (
                <div
                  ref={accountDialogRef}
                  role="dialog"
                  aria-label={accountDialog === 'profile' ? t('userMenu.profile') : t('userMenu.language')}
                  className={`absolute end-0 top-[calc(100%+0.35rem)] z-50 min-w-[16rem] rounded-xl border p-3 shadow-lg ${dashBorderClass} ${dashSurfaceClass}`}
                >
                  {accountDialog === 'profile' ? (
                    <div className="space-y-1 text-sm">
                      <p className="m-0 font-medium text-aura-text">{userLabel}</p>
                      <p className="m-0 text-aura-muted">{sessionUser?.email ?? sessionUser?.name ?? t('userMenu.noEmail')}</p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {languageChoices(locale).map((code) => {
                        const key = `language.${code}`
                        const label = t(key) === key ? code : t(key)
                        return (
                          <button
                            key={code}
                            type="button"
                            aria-pressed={code === locale}
                            onClick={() => {
                              // The SDK rejects a locale it cannot negotiate (RangeError): the current one stays.
                              const close = () => setAccountDialog(null)
                              void setLocale(code).then(close, close)
                            }}
                            className="cursor-pointer rounded-md px-2 py-1.5 text-start text-sm text-aura-text hover:bg-aura-hover"
                          >
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setAccountDialog(null)}
                    className="mt-3 cursor-pointer text-sm font-medium text-[color:var(--aura-primary-ink)]"
                  >
                    {t('userMenu.close')}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-6">
          {sessionUser ? null : (
            <p role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {t('shell.signedOut')}
            </p>
          )}
          {/* A page's render error replaces only the page, so the sidebar still navigates; the boundary
              clears when the path changes (SDK resetKeys), in the shell and standalone alike. */}
          <MFEErrorBoundary mfe={APP_ID} resetKeys={[location.pathname]}>
            <Outlet context={outletContext} />
          </MFEErrorBoundary>
        </main>
      </div>
    </div>
  )
}
