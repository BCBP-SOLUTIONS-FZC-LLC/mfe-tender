// Keyboard use of the shell chrome, with real key events (user-event), as mfe-dashboard's: the user
// menu (focus on open, arrows, Home/End, Escape back to its trigger), the account dialog it opens
// (Escape), and the theme picker (a menu of radio items: focus on the current theme, arrows, Escape).
// The behaviour is src/shared/hooks/useDismiss.ts.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../../../src/App'

async function mount() {
  window.history.replaceState({}, '', '/t/acme/tenders')
  render(<App userLabel="ada.lovelace@example.com" />)
  const user = userEvent.setup()
  const trigger = await screen.findByRole('button', { name: /Ada L/ })
  return { user, trigger }
}

/** Tabs forward until `target` has focus (fails after 60 stops, which no layout here needs). */
async function tabTo(user: ReturnType<typeof userEvent.setup>, target: HTMLElement) {
  for (let i = 0; i < 60 && document.activeElement !== target; i++) await user.tab()
  expect(target).toHaveFocus()
}

describe('user menu', () => {
  it('is reached by Tab, opens with Enter, focuses the first item, moves with the arrows and Home/End', async () => {
    const { user, trigger } = await mount()
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    await tabTo(user, trigger)
    await user.keyboard('{Enter}')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(items.length).toBeGreaterThan(2)
    expect(items[0]).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(items[1]).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(items[items.length - 1]).toHaveFocus()
    await user.keyboard('{Home}')
    expect(items[0]).toHaveFocus()
    await user.keyboard('{End}')
    expect(items[items.length - 1]).toHaveFocus()
  })

  it('closes on Escape and returns focus to its trigger', async () => {
    const { user, trigger } = await mount()
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('opens User profile from the keyboard, and Escape closes the dialog back to the trigger', async () => {
    const { user, trigger } = await mount()
    await tabTo(user, trigger)
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menuitem', { name: /User profile/ })).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'User profile' })).toHaveTextContent('ada.lovelace@example.com')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})

describe('theme picker', () => {
  it('is a menu of radio items: focus starts on the current theme, arrows and Home/End move, Enter applies', async () => {
    const { user } = await mount()
    const trigger = screen.getByRole('button', { name: 'Choose theme' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    await tabTo(user, trigger)
    await user.keyboard(' ')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const menu = screen.getByRole('menu', { name: 'Themes' })
    const items = within(menu).getAllByRole('menuitemradio')
    const checked = items.filter((item) => item.getAttribute('aria-checked') === 'true')
    expect(checked).toHaveLength(1)
    expect(checked[0]).toHaveFocus()
    expect(within(menu).getAllByRole('group').map((g) => g.getAttribute('aria-labelledby'))).toHaveLength(2)

    await user.keyboard('{End}')
    expect(items[items.length - 1]).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(items[0]).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(items[items.length - 1]).toHaveFocus()
    await user.keyboard('{Home}')
    expect(items[0]).toHaveFocus()

    const dark = within(menu).getByRole('menuitemradio', { name: 'Dark mode' })
    dark.focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('menu', { name: 'Themes' })).not.toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark')
    await user.click(trigger)
    expect(screen.getByRole('menuitemradio', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'true')
  })

  it('closes on Escape and returns focus to its trigger', async () => {
    const { user } = await mount()
    const trigger = screen.getByRole('button', { name: 'Choose theme' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu', { name: 'Themes' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('opening the theme picker closes the user menu', async () => {
    const { user, trigger } = await mount()
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Choose theme' }))
    expect(screen.getByRole('menu', { name: 'Themes' })).toBeInTheDocument()
    expect(within(document.body).queryAllByRole('menuitem')).toHaveLength(0)
  })
})
