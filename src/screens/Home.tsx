import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ButtonLink } from '../components/Button'
import { CubeBadge } from '../components/CubeBadge'

export function Home() {
  const { t } = useTranslation()
  return (
    <section className="grid items-center gap-10 py-4 lg:grid-cols-[1.3fr_1fr] lg:py-12">
      <div>
        <h1 className="text-4xl sm:text-5xl">{t('home.title')}</h1>
        <p className="mt-4 max-w-prose text-lg text-ink-muted">{t('home.lead')}</p>
        <ButtonLink to="/enter" className="mt-8 w-full sm:w-auto">
          {t('home.start')}
          <ArrowRight aria-hidden="true" size={22} strokeWidth={2.5} />
        </ButtonLink>
        <p className="mt-3 text-ink-muted">{t('home.startHint')}</p>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-bold">
          <li>
            <Link to="/timer" className="inline-flex min-h-11 items-center underline underline-offset-4">
              {t('home.timerLink')}
            </Link>
          </li>
          <li>
            <Link to="/history" className="inline-flex min-h-11 items-center underline underline-offset-4">
              {t('home.historyLink')}
            </Link>
          </li>
        </ul>
      </div>
      <CubeBadge className="mx-auto w-44 sm:w-60" />
    </section>
  )
}
