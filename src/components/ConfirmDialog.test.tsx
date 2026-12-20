import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

describe('ConfirmDialog', () => {
  it('focuses the cancel button when it opens', () => {
    render(
      <ConfirmDialog
        open={true}
        title="Test"
        body="Body"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }))
  })

  it('does not steal focus when onCancel is updated while the dialog is open', () => {
    const { rerender } = render(
      <ConfirmDialog
        open={true}
        title="Test"
        body="Body"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    // Move focus to the confirm button
    screen.getByRole('button', { name: 'Yes' }).focus()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes' }))

    // Re-render with a new onCancel (simulating a parent that re-renders on every frame)
    rerender(
      <ConfirmDialog
        open={true}
        title="Test"
        body="Body"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    // Focus must remain on the confirm button, not stolen by the effect
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes' }))
  })

  it('returns focus to the trigger element when closed', async () => {
    const user = userEvent.setup()
    function Wrapper() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <ConfirmDialog
            open={open}
            title="Test"
            body="Body"
            confirmLabel="Yes"
            cancelLabel="No"
            onConfirm={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        </>
      )
    }
    render(<Wrapper />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open' }))
  })

  it('calls the latest onCancel when Escape is pressed', async () => {
    const user = userEvent.setup()
    const onCancel2 = vi.fn()
    const { rerender } = render(
      <ConfirmDialog
        open={true}
        title="Test"
        body="Body"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    rerender(
      <ConfirmDialog
        open={true}
        title="Test"
        body="Body"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={vi.fn()}
        onCancel={onCancel2}
      />,
    )
    await user.keyboard('{Escape}')
    expect(onCancel2).toHaveBeenCalled()
  })
})
