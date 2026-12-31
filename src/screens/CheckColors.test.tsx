import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseStickerParam } from '../cube/state'
import { swapSides } from '../cube/straighten'
import { useSolveStore } from '../store/solve-store'
import { renderAt } from '../test/render'
import { randomBigCube } from '../test/vision-fakes'
import { EnterColors } from './EnterColors'

vi.mock('../solver/client', () => ({
  solve: vi.fn(async () => ({ moves: ['R', "U'"], stages: [], rotation: '' })),
  warmUpSolver: vi.fn(),
}))

const SCRAMBLED = parseStickerParam('WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB')!
// Swap positions 0 (W→B) and 9 (B→W): keeps all counts at 9, but corners URF and ULB become
// impossible pieces → badPiece error highlighting stickers {0, 8, 9, 20, 36, 47}.
const INVALID = parseStickerParam('BWWWWWWRRWBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB')!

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

  it('tab shows unsure count when a face has unsure stickers', () => {
    // Right face stickers are indices 9–17; marking 9 and 10 as unsure gives count 2
    useSolveStore.getState().loadScan(SCRAMBLED, [9, 10])
    renderAt('/check', routes)
    // Right tab's accessible name must include "2 not sure"
    expect(screen.getByRole('button', { name: /Right.*2 not sure/ })).toBeInTheDocument()
    // Front face has no unsure stickers → button name has no "not sure"
    expect(screen.queryByRole('button', { name: /Front.*not sure/ })).not.toBeInTheDocument()
  })

  it('a sticker that is both unsure and flagged is not announced as "not sure"', () => {
    // Sticker 9 is unsure AND badPiece-highlighted in INVALID; screen opens on Right face
    useSolveStore.getState().loadScan(INVALID, [9])
    renderAt('/check', routes)
    const right = screen.getByRole('group', { name: 'Right face' })
    expect(within(right).queryByRole('button', { name: /not sure/ })).not.toBeInTheDocument()
    expect(within(right).queryByTestId('unsure-badge')).not.toBeInTheDocument()
  })

  it('opens on Left face when unsure stickers are on both Left and Top, because L comes before U in entry order', () => {
    // Sticker 36 is L face (FACE_BASE[L]=36); sticker 0 is U face (FACE_BASE[U]=0)
    // ENTRY_ORDER = [F, R, B, L, U, D] → L (index 36) is found before U (index 0)
    useSolveStore.getState().loadScan(SCRAMBLED, [0, 36])
    renderAt('/check', routes)
    expect(screen.getByRole('group', { name: 'Left face' })).toBeInTheDocument()
  })

  it('clears every ? mark when the user confirms the colors, without repainting', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [9, 10, 36])
    const { user } = renderAt('/check', routes)
    const box = screen.getByRole('checkbox', { name: 'I checked: these colors match my cube' })
    expect(box).not.toBeChecked()
    await user.click(box)
    expect(screen.queryByTestId('unsure-badge')).not.toBeInTheDocument()
    expect(screen.queryByText(/hard to read/)).not.toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(SCRAMBLED)
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
  })

  it('brings the ? marks back when the box is unticked', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [9])
    const { user } = renderAt('/check', routes)
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByText('1 sticker was hard to read. It has a ? mark.')).toBeInTheDocument()
  })

  it('turns a face that was scanned at the wrong angle once the colors are confirmed', async () => {
    // Back face (45–53) held a quarter turn off.
    const turned = SCRAMBLED.map((c, i) => (i < 45 ? c : SCRAMBLED[45 + [6, 3, 0, 7, 4, 1, 8, 5, 2][i - 45]]))
    useSolveStore.getState().loadScan(turned, [])
    const { user } = renderAt('/check', routes)
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByText(/Turned to fit the rest of the cube: Back\./)).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(SCRAMBLED)
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeEnabled()
  })

  it('says so when the confirmed colors can’t be a real cube', async () => {
    useSolveStore.getState().loadScan(INVALID, [])
    const { user } = renderAt('/check', routes)
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByText(/No real cube looks like this/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
  })

  it('solves a cube that reads correctly', async () => {
    useSolveStore.getState().loadScan(SCRAMBLED, [])
    const { user } = renderAt('/check', routes)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
  })

  it('checks a scanned 4x4 whatever size is picked on the home screen', () => {
    const cube = randomBigCube(4, 2)
    useSolveStore.getState().loadScan(cube, [])
    renderAt('/check', routes)
    expect(useSolveStore.getState().stickers).toEqual(cube)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    expect(screen.getByText(/The side you scanned first, facing you/)).toBeInTheDocument()
  })

  it('swaps the right and left sides of a 4x4 that was turned the other way around', async () => {
    const cube = randomBigCube(4, 2)
    useSolveStore.getState().loadScan(swapSides(4).map((i) => cube[i]), [])
    const { user } = renderAt('/check', routes)
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByText(/right and left sides were scanned in the opposite order/)).toBeInTheDocument()
    expect(useSolveStore.getState().stickers).toEqual(cube)
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeEnabled()
  })
})
