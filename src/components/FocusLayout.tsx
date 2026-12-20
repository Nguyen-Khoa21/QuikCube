import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'

export function FocusLayout() {
  const { t } = useTranslation()
  return (
    <main id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-5xl px-4 pb-10 pt-4">
      <Suspense fallback={<p className="py-16 text-center text-ink-muted">{t('app.loading')}</p>}>
        <Outlet />
      </Suspense>
    </main>
  )
}
