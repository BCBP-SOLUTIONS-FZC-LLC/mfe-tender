// The app shell chrome (app/layouts/AppShellLayout.tsx): user menu, account dialogs, theme picker,
// sidebar, tenders sub-menu, search placeholder per section, and logout. The session user and the
// runtime config are swapped per test so the signed-out, name-only and locale cases render.
import type { ReactNode } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionUser } from '@bcbp-solutions-fzc-llc/frontend-sdk/auth'
import AppShellLayout, { defaultLogout } from '../../../src/app/layouts/AppShellLayout'

const fake = vi.hoisted(() => ({
  user: 'real' as 'real' | SessionUser | undefined,
  config: 'real' as 'real' | undefined | Record<string, unknown>,
}))

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@bcbp-solutions-fzc-llc/frontend-sdk/react')>()
  return { ...actual, useCurrentUser: () => (fake.user === 'real' ? actual.useCurrentUser() : fake.user) }
})

vi.mock('@bcbp-solutions-fzc-llc/frontend-sdk/config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@bcbp-solutions-fzc-llc/frontend-sdk/config')>()
  return { ...actual, tryGetConfig: () => (fake.config === 'real' ? actual.tryGetConfig() : fake.config) }
})

function renderShell(path: string, props: { userLabel?: string; onLogout?: () => void } = {}) {
  const page = (children: ReactNode) => <div>{children}</div>
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShellLayout {...props} />}>
          <Route path="/tenders" element={page(<Link to="/dashboard">Go to dashboard</Link>)} />
          <Route path="/dashboard" element={page(<Link to="/tenders">Go to tenders</Link>)} />
          <Route path="/dashboard/user-management" element={page('users')} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

const userMenuTrigger = () => screen.getByRole('button', { expanded: false, name: /TU|Test U/ })

afterEach(() => {
  fake.user = 'real'
  fake.config = 'real'
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('user menu', () => {
  it('opens, stays open for clicks inside, and closes on a click outside', () => {
    renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    const menu = screen.getByRole('menu')
    fireEvent.mouseDown(within(menu).getByRole('menuitem', { name: /User profile/ }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByRole('button', { name: /Test U/, expanded: true }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('shows the profile of the signed-in user', () => {
    renderShell('/tenders')
    expect(screen.getByText('Test U.')).toBeInTheDocument()
    fireEvent.click(userMenuTrigger())
    fireEvent.click(screen.getByRole('menuitem', { name: /User profile/ }))
    const dialog = screen.getByRole('dialog', { name: 'User profile' })
    expect(within(dialog).getAllByText('test.user@example.com')).toHaveLength(2)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('falls back to the name when the session has no email', () => {
    fake.user = { sub: 'u1', name: 'alex' }
    renderShell('/tenders')
    // One-word names: two letters from the word, shown as is.
    expect(screen.getByText('AL')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /alex/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /User profile/ }))
    expect(within(screen.getByRole('dialog')).getAllByText('alex')).toHaveLength(2)
  })

  it('warns when signed out and labels the user from the catalog', () => {
    fake.user = undefined
    renderShell('/tenders')
    expect(screen.getByRole('status')).toHaveTextContent(/signed out/)
    fireEvent.click(screen.getByRole('button', { name: /User/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /User profile/ }))
    expect(screen.getByText('No email on this session')).toBeInTheDocument()
  })

  it('shows U for a label with no letters before the @', () => {
    renderShell('/tenders', { userLabel: '@example.com' })
    expect(screen.getByText('U')).toBeInTheDocument()
  })

  it('toggles the theme mode from the menu', () => {
    renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    const item = screen.getByRole('menuitem', { name: /Theme mode/ })
    expect(item).toHaveTextContent('Light')
    fireEvent.click(item)
    expect(screen.getByRole('menuitem', { name: /Theme mode/ })).toHaveTextContent('Dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('img', { name: 'BCBP Solutions' }).getAttribute('src')).toMatch(/white/)
  })

  it('logs out from the menu', () => {
    const onLogout = vi.fn()
    renderShell('/tenders', { onLogout, userLabel: 'tender.admin@bcbp.example' })
    fireEvent.click(screen.getByRole('button', { name: /Tender A\./ }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Logout/ }))
    expect(onLogout).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})

describe('language dialog', () => {
  it('lists the configured locales and closes after choosing one', async () => {
    fake.config = { i18n: { defaultLocale: 'en', supportedLocales: ['en', 'fr'] }, auth: {} }
    renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }))
    const dialog = screen.getByRole('dialog', { name: 'Language' })
    expect(within(dialog).getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    // A locale with no catalog name is shown by its code.
    expect(within(dialog).getByRole('button', { name: 'fr' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(within(dialog).getByRole('button', { name: 'English' }))
    expect(await screen.findByRole('button', { name: /Test U/ })).toBeInTheDocument()
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes and keeps the current locale when the SDK refuses the one chosen', async () => {
    // 'xx' is offered by the config but no catalog supports it: the SDK's setLocale rejects (RangeError).
    fake.config = { i18n: { defaultLocale: 'en', supportedLocales: ['en', 'xx'] }, auth: {} }
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      renderShell('/tenders')
      fireEvent.click(userMenuTrigger())
      fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'xx' }))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(unhandled).not.toHaveBeenCalled()
      expect(document.documentElement.lang).not.toBe('xx')
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })

  it('adds the current locale when the config does not list it', () => {
    fake.config = { i18n: { defaultLocale: 'fr', supportedLocales: ['fr'] }, auth: {} }
    renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }))
    const names = within(screen.getByRole('dialog')).getAllByRole('button').map((b) => b.textContent)
    expect(names).toEqual(['English', 'fr', 'Close'])
  })

  it('offers only the current locale without a config, or with an empty list', () => {
    fake.config = undefined
    const { unmount } = renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }))
    expect(within(screen.getByRole('dialog')).getAllByRole('button').map((b) => b.textContent)).toEqual(['English', 'Close'])
    unmount()

    fake.config = { i18n: { defaultLocale: 'en', supportedLocales: [] }, auth: {} }
    renderShell('/tenders')
    fireEvent.click(userMenuTrigger())
    fireEvent.click(screen.getByRole('menuitem', { name: /Language/ }))
    expect(within(screen.getByRole('dialog')).getAllByRole('button').map((b) => b.textContent)).toEqual(['English', 'Close'])
  })
})

describe('theme picker', () => {
  it('opens, ignores clicks inside, closes outside, and applies a daisyUI theme', () => {
    renderShell('/tenders')
    const trigger = screen.getByRole('button', { name: 'Choose theme' })
    fireEvent.click(trigger)
    const list = screen.getByRole('menu', { name: 'Themes' })
    fireEvent.mouseDown(within(list).getAllByRole('menuitemradio')[0]!)
    fireEvent.mouseDown(trigger)
    expect(screen.getByRole('menu', { name: 'Themes' })).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu', { name: 'Themes' })).not.toBeInTheDocument()

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('menuitemradio', { name: /cupcake/i }))
    expect(screen.queryByRole('menu', { name: 'Themes' })).not.toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('cupcake')
    fireEvent.click(trigger)
    expect(screen.getByRole('menuitemradio', { name: /cupcake/i })).toHaveAttribute('aria-checked', 'true')
  })

  it('applies an app theme', () => {
    renderShell('/tenders')
    fireEvent.click(screen.getByRole('button', { name: 'Choose theme' }))
    const appTheme = screen.getAllByRole('menuitemradio').find((o) => o.getAttribute('aria-checked') === 'false')!
    fireEvent.click(appTheme)
    expect(document.documentElement.dataset.theme).not.toBe('light')
  })
})

describe('navigation chrome', () => {
  it('hides and shows the sidebar', () => {
    renderShell('/tenders')
    fireEvent.click(screen.getByRole('button', { name: 'Hide sidebar' }))
    expect(screen.getByRole('button', { name: 'Show sidebar' })).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Show sidebar' }))
    expect(screen.getByRole('button', { name: 'Hide sidebar' })).toBeInTheDocument()
  })

  it('collapses the tenders menu, and opens it again on arriving at tenders', () => {
    renderShell('/dashboard')
    const tenders = screen.getByRole('button', { name: 'Tenders' })
    expect(tenders).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'Search tickets, tenders, clients...')

    fireEvent.click(screen.getByRole('link', { name: 'Go to tenders' }))
    expect(tenders).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'Search tenders…')

    fireEvent.click(tenders)
    expect(screen.queryByRole('link', { name: 'All tenders' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Go to dashboard' }))
    expect(tenders).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(tenders)
    expect(screen.getByRole('link', { name: 'All tenders' })).toBeInTheDocument()
  })

  it('searches users under user management', () => {
    renderShell('/dashboard/user-management')
    expect(screen.getByRole('searchbox')).toHaveAttribute('placeholder', 'Search users by name or email…')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'alex' } })
    expect(screen.getByRole('searchbox')).toHaveValue('alex')
  })
})

describe('defaultLogout', () => {
  it('goes to the configured sign-in URL without its trailing slash', () => {
    fake.config = { auth: { signInUrl: 'https://signin.example.com/' } }
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
    defaultLogout()
    expect(assign).toHaveBeenCalledWith('https://signin.example.com')
  })

  it.each([
    ['no runtime config', undefined],
    ['a config without auth.signInUrl', { auth: {} }],
  ])('reloads the page root with %s: nothing environment-specific is compiled in', (_case, config) => {
    fake.config = config
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
    defaultLogout()
    expect(assign).toHaveBeenCalledWith('/')
  })
})
