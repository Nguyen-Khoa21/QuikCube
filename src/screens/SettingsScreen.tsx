import { useTranslation } from 'react-i18next'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { SUPPORTED_LANGUAGES, type Language } from '../i18n'
import type { CameraFacing } from '../camera/camera'
import { useSettings, type Speed, type ThemeMode } from '../store/settings-store'

export function SettingsScreen() {
  const { t, i18n } = useTranslation()
  const themeMode = useSettings((s) => s.themeMode)
  const setThemeMode = useSettings((s) => s.setThemeMode)
  const speed = useSettings((s) => s.speed)
  const setSpeed = useSettings((s) => s.setSpeed)
  const camera = useSettings((s) => s.camera)
  const setCamera = useSettings((s) => s.setCamera)
  const language = (i18n.resolvedLanguage ?? 'en') as Language

  return (
    <section className="max-w-xl">
      <h1 className="text-4xl">{t('settings.title')}</h1>
      <ChoiceGroup<Language>
        legend={t('settings.language')}
        name="language"
        value={language}
        options={SUPPORTED_LANGUAGES.map((l) => ({ value: l, label: t(`languages.${l}`) }))}
        onChange={(l) => void i18n.changeLanguage(l)}
      />
      <ChoiceGroup<ThemeMode>
        legend={t('settings.theme')}
        name="theme"
        value={themeMode}
        options={[
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ]}
        onChange={setThemeMode}
      />
      <ChoiceGroup<Speed>
        legend={t('settings.speed')}
        name="speed"
        value={speed}
        options={[
          { value: 'slow', label: t('settings.speedSlow') },
          { value: 'normal', label: t('settings.speedNormal') },
          { value: 'fast', label: t('settings.speedFast') },
        ]}
        onChange={setSpeed}
      />
      <ChoiceGroup<CameraFacing>
        legend={t('settings.camera')}
        name="camera"
        value={camera}
        options={[
          { value: 'user', label: t('settings.cameraUser') },
          { value: 'environment', label: t('settings.cameraEnvironment') },
        ]}
        onChange={setCamera}
      />
    </section>
  )
}
