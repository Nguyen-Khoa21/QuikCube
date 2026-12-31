import type { TFunction } from 'i18next'
import type { CubeSize } from '../../cube/types'
import type { ValidationError } from '../../cube/validate'

export function errorMessage(t: TFunction, error: ValidationError, size: CubeSize): string {
  switch (error.kind) {
    case 'empty':
      return t('errors.empty', { n: error.n })
    case 'count':
      return t('errors.count', { n: error.n, each: size * size, color: t(`colors.${error.color}`) })
    default:
      return t(`errors.${error.kind}`)
  }
}

export function highlightedStickers(errors: readonly ValidationError[]): Set<number> {
  const set = new Set<number>()
  for (const e of errors) if ('stickers' in e) for (const i of e.stickers) set.add(i)
  return set
}
