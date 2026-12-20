import { Box, History, Settings as SettingsIcon, Timer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet } from 'react-router'

const NAV_ITEMS = [
  { to: '/', label: 'nav.solve', Icon: Box, end: true },
  { to: '/timer', label: 'nav.timer', Icon: Timer, end: false },
  { to: '/history', label: 'nav.history', Icon: History, end: false },
  { to: '/settings', label: 'nav.settings', Icon: SettingsIcon, end: false },
] as const

export function AppShell() {
  const { t } = useTranslation()
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-button focus:border-[2.5px] focus:border-ink focus:bg-surface focus:px-4 focus:py-2"
      >
        {t('app.skipToContent')}
      </a>
      <header className="sticky top-0 z-20 border-b-[2.5px] border-ink bg-bg">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/" className="font-heading text-2xl font-bold">
            {t('app.name')}
          </Link>
          <nav
            aria-label={t('nav.label')}
            className="fixed inset-x-0 bottom-0 z-20 border-t-[2.5px] border-ink bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0"
          >
            <ul className="mx-auto grid max-w-md grid-cols-4 lg:flex lg:max-w-none lg:gap-2">
              {NAV_ITEMS.map(({ to, label, Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 text-sm font-bold lg:min-h-11 lg:flex-row lg:gap-2 lg:rounded-button lg:px-4 lg:text-base ${
                        isActive ? 'text-ink lg:bg-accent-soft' : 'text-ink-muted hover:text-ink'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`flex h-8 w-12 items-center justify-center rounded-full lg:h-auto lg:w-auto ${
                            isActive ? 'bg-accent-soft lg:bg-transparent' : ''
                          }`}
                        >
                          <Icon aria-hidden="true" size={22} strokeWidth={2.25} />
                        </span>
                        {t(label)}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-5xl px-4 pb-28 pt-6 lg:pb-12">
        <Outlet />
      </main>
    </div>
  )
}
