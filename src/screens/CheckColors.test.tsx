import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseStickerParam } from '../cube/state'
import { useSolveStore } from '../store/solve-store'
import { renderAt } from '../test/render'
import { EnterColors } from './EnterColors'

vi.mock('../solver/client', () => ({
  solve: vi.fn(async () => ['R', "U'"]),
  warmUpSolver: vi.fn(),
}))

const SCRAMBLED = parseStickerParam('WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB')!

const routes = (
  <>
    <Route path="/check" element={<EnterColors variant="check" />} />
    <Route path="/scan" element={<p>scan page</p>} />
    <Route path="/solve" element={<p>solve page</p>} />
  </>
)

describe('Check colors', () => {
  beforeEach(() => useSolveStore.getState().reset())

  it('opens on the first face with an unsure sticker and marks it', () => {
    // Stickers 9 and 10 are row 1, columns 1 and 2 of the Right face (both blue in this scramble).
    useSolveStore.getState().loadScan(SCRAMBLED, [9, 10])
    renderAt('/check', routes)
    expect(screen.getByRole('heading', { level: 1, name: 'Check the colors' })).toBeInTheDocument()
    expect(screen.getByText('2 stickers were hard to read. They have a ? mark.')).toBeInTheDocument()
    const right = screen.getByRole('group', { name: 'Right face' })
    expect(within(right).getByRole('button', { name: 'Row 1, column 1: blue, not sure' })).toBeInTheDocument()
    expect(within(right).getAllByTestId('unsure-badge')).toHaveLength(2)
  })

  it('fixing a sticker clears its mark', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [9])
    const { user } = renderAt('/check', routes)
    expect(screen.getByText('1 sticker was hard to read. It has a ? mark.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'blue' }))
    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: blue, not sure' }))
    expect(screen.getByRole('button', { name: 'Row 1, column 1: blue' })).toBeInTheDocument()
    expect(screen.queryByText(/hard to read/)).not.toBeInTheDocument()
  })

  it('offers to scan again instead of clearing', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [])
    const { user } = renderAt('/check', routes)
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Scan again' }))
    expect(screen.getByText('scan page')).toBeInTheDocument()
  })

  it('solves a cube that reads correctly', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [])
    const { user } = renderAt('/check', routes)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
  })
})
