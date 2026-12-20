import { afterEach, describe, expect, it } from 'vitest'
import i18n from './index'
import { en } from './locales/en'
import { vi } from './locales/vi'

function leaves(obj: object, prefix = ''): [string, unknown][] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? leaves(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v] as [string, unknown]],
  )
}

describe('i18n', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('every English key has a non-empty Vietnamese translation', () => {
    const viMap = new Map(leaves(vi))
    for (const [key] of leaves(en)) {
      expect(viMap.get(key), key).toEqual(expect.any(String))
      expect((viMap.get(key) as string).length, key).toBeGreaterThan(0)
    }
  })

  it('switches language and updates <html lang>', async () => {
    await i18n.changeLanguage('vi')
    expect(i18n.t('nav.settings')).toBe('Cài đặt')
    expect(document.documentElement.lang).toBe('vi')
    await i18n.changeLanguage('en')
    expect(i18n.t('nav.settings')).toBe('Settings')
    expect(document.documentElement.lang).toBe('en')
  })

  it('interpolates values', () => {
    expect(i18n.t('solve.progress', { current: 3, total: 20 })).toBe('Move 3 of 20')
  })
})
