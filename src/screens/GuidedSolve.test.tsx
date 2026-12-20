import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import GuidedSolve from './GuidedSolve'

vi.mock('../player/CubePlayer', () => ({
  CubePlayer: ({ label, step }: { label: string; step: number }) => <div role="img" aria-label={label} data-step={step} />,
}))

const routes = (
  <>
    <Route path="/solve" element={<GuidedSolve />} />
    <Route path="/solved" element={<p>solved page</p>} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('GuidedSolve', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    useSolveStore.getState().startSolve(['R', "U'"], 0)
  })

  it('shows the current move with notation and a plain-language caption', () => {
    renderAt('/solve', routes)
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('R')).toBeInTheDocument()
    expect(screen.getByText('Turn the right side up, away from you')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
  })

  it('steps forward and back with the buttons, then finishes', async () => {
    const { user } = renderAt('/solve', routes)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Move 2 of 2')).toBeInTheDocument()
    expect(screen.getByText('U\u2032')).toBeInTheDocument()
    expect(screen.getByText('Turn the top layer to the right')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('solved page')).toBeInTheDocument()
    expect(useSolveStore.getState().finishedAt).not.toBeNull()
  })

  it('supports the keyboard', async () => {
    const { user } = renderAt('/solve', routes)
    await user.keyboard('{ArrowRight}')
    expect(screen.getByText('Move 2 of 2')).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
  })

  it('announces each move to screen readers', async () => {
    const { user } = renderAt('/solve', routes)
    const live = screen.getByTestId('move-announcer')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('Move 1 of 2. Turn the right side up, away from you')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(live).toHaveTextContent('Move 2 of 2. Turn the top layer to the right')
  })

  it('asks before leaving, and clears the solve when you leave', async () => {
    const { user } = renderAt('/solve', routes)
    await user.click(screen.getByRole('button', { name: 'Exit' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Leave this solve?' })
    await user.click(within(dialog).getByRole('button', { name: 'Leave' }))
    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(useSolveStore.getState().moves).toEqual([])
  })

  it('sends you to color entry when there is nothing to solve', () => {
    useSolveStore.getState().reset()
    renderAt('/solve', routes)
    expect(screen.getByText('enter page')).toBeInTheDocument()
  })
})
