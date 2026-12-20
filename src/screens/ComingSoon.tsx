import { useTranslation } from 'react-i18next'
import { ButtonLink } from '../components/Button'

export function ComingSoon({ kind }: { kind: 'timer' | 'history' }) {
  const { t } = useTranslation()
  return (
    <section className="max-w-xl">
      <h1 className="text-4xl">{t(`nav.${kind}`)}</h1>
      <div className="mt-6 rounded-card border-[2.5px] border-ink bg-surface p-5">
        <p className="font-heading text-xl font-bold">{t('soon.title')}</p>
        <p className="mt-2 text-ink-muted">{t(`soon.${kind}`)}</p>
      </div>
      <ButtonLink to="/" variant="secondary" className="mt-6">
        {t('soon.back')}
      </ButtonLink>
    </section>
  )
}
