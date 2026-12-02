// useDismiss (src/shared/hooks/useDismiss.ts), with real key and pointer events: the tender list's filter drawer uses it
// (Escape and an outside press close it, focus returns to its trigger), and a role="menu" panel gets its menu keys.
import { useRef, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { useDismiss } from '../../../src/shared/hooks/useDismiss'

function Popup({ menu = false }: { menu?: boolean }) {
  const [open, setOpen] = useState(true)
  const panel = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), { panelRef: panel, trigger: '[data-trigger]', menu })
  return (
    <div>
      <button data-trigger onClick={() => setOpen((o) => !o)}>
        trigger
      </button>
      <p>outside</p>
      {open ? (
        <div ref={panel} role={menu ? 'menu' : 'dialog'} aria-label="panel">
          <button role={menu ? 'menuitem' : undefined}>one</button>
          <button role={menu ? 'menuitemradio' : undefined} aria-checked="true">two</button>
          <button role={menu ? 'menuitem' : undefined}>three</button>
        </div>
      ) : null}
    </div>
  )
}

describe('useDismiss', () => {
  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    render(<Popup />)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'trigger' })).toHaveFocus()
  })

  it('closes on a press outside, but not on a press inside or on the trigger', async () => {
    const user = userEvent.setup()
    render(<Popup />)
    await user.click(screen.getByRole('button', { name: 'one' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByText('outside'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('moves focus in a menu: the checked item first, arrows wrap, Home and End jump, other keys are left alone', async () => {
    const user = userEvent.setup()
    render(<Popup menu />)
    expect(screen.getByRole('menuitemradio', { name: 'two' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'three' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'one' })).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'three' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('menuitem', { name: 'one' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('menuitem', { name: 'three' })).toHaveFocus()
    await user.keyboard('a')
    expect(screen.getByRole('menuitem', { name: 'three' })).toHaveFocus()
  })

  it('does nothing in a menu with no items', async () => {
    const user = userEvent.setup()
    render(<Popup menu />)
    for (const b of screen.getAllByRole('menuitem')) b.setAttribute('disabled', '')
    screen.getByRole('menuitemradio').setAttribute('disabled', '')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })
})
