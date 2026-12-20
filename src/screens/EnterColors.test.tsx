import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import { solve } from '../solver/client'
import { EnterColors } from './EnterColors'

vi.mock('../solver/client', () => ({
  solve: vi.fn(async () => ['R', "U'"]),
  warmUpSolver: vi.fn(),
}))

const SCRAMBLED = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'
const TWISTED = 'WWWWWWWWGWRRRRRRRRGGRGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'
const SOLVED = 'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'

const routes = (
  <>
    <Route path="/enter" element={<EnterColors />} />
    <Route path="/solve" element={<p>solve page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('EnterColors', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    vi.mocked(solve).mockClear()
  })

  it('starts blank, with Solve disabled and a helpful message', () => {
    renderAt('/enter', routes)
    expect(screen.getByText('48 stickers are still blank. Pick a color, then tap the blank stickers.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
  })

  it('paints a sticker with the chosen color; centers are fixed', async () => {
    const { user } = renderAt('/enter', routes)
    await user.click(screen.getByRole('button', { name: 'red' }))
    const front = screen.getByRole('group', { name: 'Front face' })
    await user.click(within(front).getByRole('button', { name: 'Row 1, column 1: blank' }))
    expect(within(front).getByRole('button', { name: 'Row 1, column 1: red' })).toBeInTheDocument()
    expect(within(front).getByRole('button', { name: 'Center, always green' })).toBeDisabled()
  })

  it('switches faces with the tabs', async () => {
    const { user } = renderAt('/enter', routes)
    await user.click(screen.getByRole('button', { name: /^Top/ }))
    expect(screen.getByRole('group', { name: 'Top face' })).toBeInTheDocument()
  })

  it('explains an impossible cube and keeps Solve disabled', () => {
    renderAt(`/enter?state=${TWISTED}`, routes)
    expect(screen.getByText(/One corner looks twisted/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
  })

  it('solves a valid cube and goes to the guided solve', async () => {
    const { user } = renderAt(`/enter?state=${SCRAMBLED}`, routes)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
    expect(solve).toHaveBeenCalledWith('UUUUUUURRBBBDRRDRRRDDRFFRFFDLLDDBDDBFFFLLFLLFLLLUBBUBB')
    expect(useSolveStore.getState().moves).toEqual(['R', "U'"])
  })

  it('says so when the cube is already solved', async () => {
    vi.mocked(solve).mockResolvedValueOnce([])
    const { user } = renderAt(`/enter?state=${SOLVED}`, routes)
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText(/already solved/)).toBeInTheDocument()
  })

  it('asks before clearing all colors', async () => {
    const { user } = renderAt(`/enter?state=${SCRAMBLED}`, routes)
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Clear all colors?' })
    await user.click(within(dialog).getByRole('button', { name: 'Clear all' }))
    expect(screen.getByText(/48 stickers are still blank/)).toBeInTheDocument()
  })
})
