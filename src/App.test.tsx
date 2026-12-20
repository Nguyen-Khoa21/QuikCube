import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { appRoutes } from './App'
import { renderAt } from './test/render'

describe('app shell', () => {
  it('shows the four main sections with icon and label', () => {
    renderAt('/', appRoutes)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    for (const name of ['Solve', 'Timer', 'History', 'Settings']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument()
    }
    expect(within(nav).getByRole('link', { name: 'Solve' })).toHaveAttribute('aria-current', 'page')
  })

  it('home has one primary action that leads to color entry', () => {
    renderAt('/', appRoutes)
    expect(screen.getByRole('heading', { level: 1, name: 'Solve your cube, one move at a time' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Solve my cube' })).toHaveAttribute('href', '/enter')
  })

  it('navigates to the timer placeholder', async () => {
    const { user } = renderAt('/', appRoutes)
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Timer' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Timer' })).toBeInTheDocument()
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
  })

  it('has a skip link to the main content', () => {
    renderAt('/', appRoutes)
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main')
  })
})
