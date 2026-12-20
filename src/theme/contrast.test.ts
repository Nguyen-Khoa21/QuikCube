// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')

function tokens(blockPattern: RegExp): Record<string, string> {
  const block = css.match(blockPattern)?.[1]
  if (!block) throw new Error(`Token block not found: ${blockPattern}`)
  const out: Record<string, string> = {}
  for (const m of block.matchAll(/--qc-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) out[m[1]] = m[2]
  return out
}

const themes = {
  light: tokens(/:root\s*\{([^}]*)\}/),
  dark: tokens(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/),
}

const TEXT_PAIRS: [fg: string, bg: string][] = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink', 'accent-soft'],
  ['ink-muted', 'bg'],
  ['ink-muted', 'surface'],
  ['on-accent', 'accent'],
  ['success', 'bg'],
  ['success', 'surface'],
  ['danger', 'bg'],
  ['danger', 'surface'],
]

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for equal colors', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
  })
})

describe.each(Object.entries(themes))('%s theme', (_name, t) => {
  it.each(TEXT_PAIRS)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5)
  })

  it('focus ring is at least 3:1 against the page', () => {
    expect(contrastRatio(t.focus, t.bg)).toBeGreaterThanOrEqual(3)
  })
})
