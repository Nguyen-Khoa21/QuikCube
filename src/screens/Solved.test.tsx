import { screen } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import { Solved } from './Solved'

const routes = (
  <>
    <Route path="/solved" element={<Solved />} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('Solved', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    useSolveStore.getState().paint(0, 'R')
    useSolveStore.getState().startSolve({ moves: ['R', "U'"], stages: [], rotation: '' }, 0)
    useSolveStore.getState().finish(65_000)
  })

  it('shows move count and time', () => {
    renderAt('/solved', routes)
    expect(screen.getByRole('heading', { level: 1, name: 'Solved!' })).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('1:05')).toBeInTheDocument()
  })

  it('"Solve another" clears everything and opens color entry', async () => {
    const { user } = renderAt('/solved', routes)
    await user.click(screen.getByRole('button', { name: 'Solve another' }))
    expect(await screen.findByText('enter page')).toBeInTheDocument()
    expect(useSolveStore.getState().moves).toEqual([])
    expect(useSolveStore.getState().stickers[0]).toBeNull()
  })
})
