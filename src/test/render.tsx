import type { ReactNode } from 'react'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes } from 'react-router'
import i18n from '../i18n'

/** Renders `<Route>` elements inside a MemoryRouter at `path`, in English. */
export function renderAt(path: string, routes: ReactNode) {
  void i18n.changeLanguage('en')
  const user = userEvent.setup()
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>{routes}</Routes>
    </MemoryRouter>,
  )
  return { user, ...result }
}
