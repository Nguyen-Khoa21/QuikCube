import { screen } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettings } from '../store/settings-store'
import { renderAt } from '../test/render'
import { Home } from './Home'

const routes = <Route path="/" element={<Home />} />

describe('Home', () => {
  beforeEach(() => useSettings.getState().setCubeSize(3))

  it('starts with a 3x3 and remembers another size', async () => {
    const { user, unmount } = renderAt('/', routes)
    expect(screen.getByRole('group', { name: 'Cube size' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '3x3' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: '5x5' }))
    expect(useSettings.getState().cubeSize).toBe(5)
    unmount()
    renderAt('/', routes)
    expect(screen.getByRole('radio', { name: '5x5' })).toBeChecked()
  })
})
