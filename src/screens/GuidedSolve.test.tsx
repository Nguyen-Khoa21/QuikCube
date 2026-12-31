import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import GuidedSolve from './GuidedSolve'

vi.mock('../player/CubePlayer', () => ({
  CubePlayer: ({ label, step, size, setupAlg }: { label: string; step: number; size: number; setupAlg: string }) => (
    <div role="img" aria-label={label} data-step={step} data-size={size} data-setup={setupAlg} />
  ),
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
    useSolveStore.getState().clearStickers(3)
    useSolveStore.getState().startSolve({ moves: ['R', "U'"], stages: [], rotation: '' }, 0)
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

  describe('on a 4x4', () => {
    beforeEach(() => {
      useSolveStore.getState().clearStickers(4)
      useSolveStore.getState().startSolve(
        {
          moves: ['Rw', "Uw'", 'R'],
          stages: [
            { kind: 'centers', start: 0 },
            { kind: 'edges', start: 1 },
            { kind: 'finish', start: 2 },
          ],
          rotation: 'x',
        },
        0,
      )
    })

    it('shows the part of the solve, how to hold the cube and two-layer turns', async () => {
      const { user } = renderAt('/solve', routes)
      expect(screen.getByText('Part 1 of 3: Fill in the centers')).toBeInTheDocument()
      expect(screen.getByText(/Hold your cube like the one shown here/)).toBeInTheDocument()
      expect(screen.getByText('Turn the two right layers up, away from you')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Next' }))
      expect(screen.getByText('Part 2 of 3: Pair up the edges')).toBeInTheDocument()
      expect(screen.queryByText(/Hold your cube like/)).not.toBeInTheDocument()
      expect(screen.getByText('Turn the top two layers to the right')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Next' }))
      expect(screen.getByText('Part 3 of 3: Finish it like a 3x3')).toBeInTheDocument()
    })

    it('starts the 3D cube from the scanned cube, held the same way', () => {
      renderAt('/solve', routes)
      const player = screen.getByRole('img')
      expect(player).toHaveAttribute('data-size', '4')
      expect(player).toHaveAttribute('data-setup', "x R' Uw Rw'")
    })

    it('announces a part only when it begins', async () => {
      useSolveStore.getState().startSolve({ moves: ['Rw', 'U'], stages: [{ kind: 'centers', start: 0 }], rotation: '' }, 0)
      const { user } = renderAt('/solve', routes)
      const live = screen.getByTestId('move-announcer')
      expect(live).toHaveTextContent('Part 1 of 1: Fill in the centers. Move 1 of 2. Turn the two right layers up')
      await user.click(screen.getByRole('button', { name: 'Next' }))
      expect(live).not.toHaveTextContent('Part')
    })
  })
})
