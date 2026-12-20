# QuikCube Foundations + Solve Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build phases 0 and 1 of the spec (`docs/superpowers/specs/2026-12-20-cube-solver-design.md`): a themed, bilingual React app where a user enters a scrambled cube's colors by hand and is guided through the fastest solution on an animated 3D cube.

**Architecture:** A Vite + React single-page app. Pure TypeScript modules hold the logic: `cube/` (sticker model + validation), `solver/` (Kociemba via `cubejs`, run in a Web Worker) and `moves` (notation helpers). The UI reads from two Zustand stores (settings, solve) and renders the 3D cube through a thin wrapper around cubing.js `TwistyPlayer`. Design tokens live as CSS variables and are exposed to Tailwind v4, so light and dark themes switch with one `data-theme` attribute.

**Tech Stack:** Vite 8, React 19, TypeScript 7, Tailwind CSS 4, React Router 8, Zustand 5, i18next 27 + react-i18next 18, cubejs 1.3.2 (MIT), cubing 0.66.1 (`cubing/twisty`), lucide-react, Fontsource (Baloo 2, Nunito, JetBrains Mono), Vitest 5 + Testing Library + jsdom, Playwright.

**Conventions for every task:**
- Commands run from the project root `C:\Users\Admin\Claude Code\QuikCube` in Git Bash.
- End every commit message with a blank line, then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Components use semantic Tailwind tokens (`bg-surface`, `text-ink`, `border-ink` …), never raw hex. The only hex values live in `src/index.css` and `src/cube/colors.ts`.
- Facts checked before writing this plan: `cubejs` solves any state in 22 moves or fewer after a ~1.5 s `Cube.initSolver()`; `solve()` on an already solved cube returns a non-empty no-op sequence, so we check `isSolved()` first; `Cube.fromString()` doesn't validate input, so we validate ourselves.

---

## File map

```
QuikCube/
├─ .gitignore
├─ package.json, tsconfig.json, vite.config.ts, vitest.full.config.ts, playwright.config.ts
├─ index.html                         theme boot script (no flash of wrong theme)
├─ design-system/MASTER.md            Toy box design rules (ui-ux-pro-max pattern)
├─ e2e/solve.spec.ts                  end-to-end: hand entry → solved, language, theme
└─ src/
   ├─ main.tsx, App.tsx               entry + routes
   ├─ index.css                       Tailwind + tokens (light/dark) + fonts + motion
   ├─ test/setup.ts, test/render.tsx  Vitest setup + render helper
   ├─ types/cubejs.d.ts               types for the cubejs package
   ├─ lib/format.ts                   formatDuration
   ├─ theme/contrast.ts               WCAG contrast math
   ├─ theme/theme.ts                  resolveTheme, applyTheme
   ├─ theme/useThemeSync.ts           keeps <html data-theme> in sync
   ├─ i18n/index.ts                   i18next setup
   ├─ i18n/locales/en.ts, vi.ts       all UI strings
   ├─ store/settings-store.ts         theme mode + animation speed (localStorage)
   ├─ store/solve-store.ts            stickers, moves, step, timing (sessionStorage)
   ├─ cube/types.ts                   Color, Face, indices, default scheme
   ├─ cube/colors.ts                  sticker hex + letter colors
   ├─ cube/state.ts                   sticker arrays ↔ facelet strings, URL param
   ├─ cube/facelets.ts                corner/edge facelet tables
   ├─ cube/validate.ts                plain-language validation errors
   ├─ moves.ts                        notation: invert, format, caption keys
   ├─ solver/kociemba.ts              cubejs wrapper (pure, testable in Node)
   ├─ solver/protocol.ts              worker message types
   ├─ solver/solver.worker.ts         Web Worker entry
   ├─ solver/client.ts                promise API for the UI
   ├─ player/CubePlayer.tsx           TwistyPlayer wrapper
   ├─ components/                     Button, AppShell, FocusLayout, ConfirmDialog, ChoiceGroup, CubeBadge
   └─ screens/                        Home, ComingSoon, SettingsScreen, EnterColors (+ enter/*), GuidedSolve, Solved
```

---

### Task 1: Project scaffold, git, test runner

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.full.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/test/setup.ts`
- Test: `src/App.test.tsx`

- [ ] **Step 1: Initialise git on `main` and commit the existing docs**

The GitHub repo (`https://github.com/Nguyen-Khoa21/QuikCube.git`) is empty, so this first version is built on `main` and pushed there at the end (Task 15).

```bash
git init -b main
git add docs
git commit -m "docs: add QuikCube design spec and phase 0+1 plan"
```

- [ ] **Step 2: Create `.gitignore`**

```gitignore
node_modules
dist
coverage
test-results
playwright-report
.env
.env.*
*.local
.DS_Store
```

- [ ] **Step 3: Create `package.json`**

```json
{
  "name": "quikcube",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -p tsconfig.json && vite build",
    "preview": "vite preview",
    "typecheck": "tsc -p tsconfig.json",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:solver-full": "vitest run --config vitest.full.config.ts",
    "e2e": "playwright test"
  },
  "dependencies": {
    "@fontsource-variable/baloo-2": "^5.3.1",
    "@fontsource-variable/jetbrains-mono": "^5.3.1",
    "@fontsource-variable/nunito": "^5.3.1",
    "cubejs": "1.3.2",
    "cubing": "0.66.1",
    "i18next": "^27.2.15",
    "i18next-browser-languagedetector": "^8.3.2",
    "lucide-react": "^1.94.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-i18next": "^18.0.4",
    "react-router": "^8.5.5",
    "zustand": "^5.1.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.66.1",
    "@tailwindcss/vite": "^4.3.5",
    "@testing-library/jest-dom": "^8.0.0",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.15",
    "@types/node": "^26.6.12",
    "@types/react": "^19.3.4",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.1",
    "jsdom": "^31.3.0",
    "tailwindcss": "^4.3.5",
    "typescript": "^7.1.2",
    "vite": "^8.4.4",
    "vitest": "^5.1.2"
  }
}
```

`cubing` is pinned exactly because it's pre-1.0 (spec risk table). `cubejs` is pinned because its API is old and stable.

- [ ] **Step 4: Install**

Run: `npm install`
Expected: finishes with `added N packages`, no `ERR!` lines.

- [ ] **Step 5: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "e2e", "vite.config.ts", "vitest.full.config.ts", "playwright.config.ts"]
}
```

- [ ] **Step 6: Create `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  optimizeDeps: { include: ['cubejs'] },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
```

- [ ] **Step 7: Create `vitest.full.config.ts`** (runs everything plus the 1,000-cube solver property test)

```ts
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      env: { SOLVER_RUNS: '1000' },
      testTimeout: 600_000,
    },
  }),
)
```

- [ ] **Step 8: Create `index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#FFF4E2" />
    <meta name="description" content="Solve your Rubik's cube one move at a time." />
    <title>QuikCube</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 9: Create `src/index.css`** (Task 2 replaces it with the full token file)

```css
@import "tailwindcss";
```

- [ ] **Step 10: Create `src/test/setup.ts`**

```ts
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  // jsdom has no matchMedia. Default: light scheme, motion allowed.
  if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  }

  afterEach(async () => {
    const { cleanup } = await import('@testing-library/react')
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
  })
}
```

- [ ] **Step 11: Write the failing test `src/App.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from './App'

it('renders the app name', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'QuikCube' })).toBeInTheDocument()
})
```

- [ ] **Step 12: Run it to make sure it fails**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL, `Failed to resolve import "./App"`.

- [ ] **Step 13: Create `src/App.tsx` and `src/main.tsx`**

`src/App.tsx`:

```tsx
export default function App() {
  return <h1>QuikCube</h1>
}
```

`src/main.tsx`:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/baloo-2'
import '@fontsource-variable/nunito'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 14: Run tests, typecheck, and the dev server**

Run: `npm test`
Expected: `1 passed`.

Run: `npm run typecheck`
Expected: no output, exit code 0.

Run: `npm run dev`, open `http://localhost:5173`.
Expected: the heading "QuikCube" shows. Stop the server with Ctrl+C.

- [ ] **Step 15: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json vite.config.ts vitest.full.config.ts index.html src
git commit -m "chore: scaffold Vite React TypeScript app with Vitest"
```

---

### Task 2: Toy box design tokens, fonts, contrast checks

**Files:**
- Create: `src/theme/contrast.ts`
- Modify: `src/index.css` (full replacement)
- Test: `src/theme/contrast.test.ts`

- [ ] **Step 1: Write the failing test `src/theme/contrast.test.ts`**

```ts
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
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/theme/contrast.test.ts`
Expected: FAIL, `Failed to resolve import "./contrast"`.

- [ ] **Step 3: Create `src/theme/contrast.ts`**

```ts
function channel(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance of a #RRGGBB color. */
export function luminance(hex: string): number {
  const n = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16))
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG contrast ratio between two #RRGGBB colors (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
```

- [ ] **Step 4: Replace `src/index.css` with the token file**

```css
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

/* Toy box tokens. Light is the default; dark is set by <html data-theme="dark">. */
:root {
  --qc-bg: #FFF4E2;
  --qc-surface: #FFFBF3;
  --qc-ink: #1F1A14;
  --qc-ink-muted: #6B5E50;
  --qc-accent: #FF6A13;
  --qc-on-accent: #1F1A14;
  --qc-accent-soft: #FFE3CC;
  --qc-focus: #0051BA;
  --qc-success: #00754A;
  --qc-danger: #C8102E;
  color-scheme: light;
}

:root[data-theme="dark"] {
  --qc-bg: #1A1612;
  --qc-surface: #251F19;
  --qc-ink: #FFF4E2;
  --qc-ink-muted: #C9BBA8;
  --qc-accent: #FF7A2B;
  --qc-on-accent: #1A1612;
  --qc-accent-soft: #3A2A1C;
  --qc-focus: #6FA8FF;
  --qc-success: #4CD39A;
  --qc-danger: #FF6B7D;
  color-scheme: dark;
}

@theme inline {
  --color-bg: var(--qc-bg);
  --color-surface: var(--qc-surface);
  --color-ink: var(--qc-ink);
  --color-ink-muted: var(--qc-ink-muted);
  --color-accent: var(--qc-accent);
  --color-on-accent: var(--qc-on-accent);
  --color-accent-soft: var(--qc-accent-soft);
  --color-focus: var(--qc-focus);
  --color-success: var(--qc-success);
  --color-danger: var(--qc-danger);
}

@theme {
  /* Cube colors belong to the cube: use these only for stickers and the cube body. */
  --color-sticker-w: #F4F2EC;
  --color-sticker-y: #FFD500;
  --color-sticker-r: #C8102E;
  --color-sticker-o: #FF5800;
  --color-sticker-b: #0051BA;
  --color-sticker-g: #009E60;
  --color-cube-body: #1F1A14;

  --font-heading: "Baloo 2 Variable", ui-rounded, system-ui, sans-serif;
  --font-body: "Nunito Variable", system-ui, sans-serif;
  --font-mono: "JetBrains Mono Variable", ui-monospace, monospace;

  --radius-card: 18px;
  --radius-button: 12px;

  --animate-pop: qc-pop 600ms cubic-bezier(0.2, 0.9, 0.3, 1.2) 1;
  @keyframes qc-pop {
    0% { transform: scale(0.6) rotate(-8deg); opacity: 0; }
    60% { transform: scale(1.06) rotate(2deg); opacity: 1; }
    100% { transform: scale(1) rotate(-4deg); opacity: 1; }
  }
}

@layer base {
  html {
    background: var(--qc-bg);
    color: var(--qc-ink);
    font-family: var(--font-body);
    font-size: 100%;
    line-height: 1.55;
    -webkit-text-size-adjust: 100%;
  }
  body {
    margin: 0;
    min-height: 100dvh;
  }
  h1, h2, h3 {
    font-family: var(--font-heading);
    font-weight: 700;
    line-height: 1.15;
  }
  button, [role="button"], label:has(input) {
    cursor: pointer;
    touch-action: manipulation;
  }
  button:disabled {
    cursor: not-allowed;
  }
  :focus-visible {
    outline: 3px solid var(--qc-focus);
    outline-offset: 2px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/theme/contrast.test.ts`
Expected: PASS, 25 tests (1 + 2 × 12). Measured ratios for reference: light muted/bg 5.77, on-accent/accent 6.02, danger/bg 5.40; dark danger/surface 5.94.

- [ ] **Step 6: Commit**

```bash
git add src/index.css src/theme
git commit -m "feat: add Toy box light/dark tokens, fonts and contrast tests"
```

---

### Task 3: Settings store and theme switching

**Files:**
- Create: `src/store/settings-store.ts`, `src/theme/theme.ts`, `src/theme/useThemeSync.ts`
- Modify: `index.html` (add the boot script)
- Test: `src/theme/theme.test.ts`

- [ ] **Step 1: Write the failing test `src/theme/theme.test.ts`**

```ts
import { afterEach, describe, expect, it } from 'vitest'
import { applyTheme, resolveTheme } from './theme'
import { useSettings } from '../store/settings-store'

describe('resolveTheme', () => {
  it.each([
    ['system', false, 'light'],
    ['system', true, 'dark'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
  ] as const)('%s with prefersDark=%s gives %s', (mode, prefersDark, expected) => {
    expect(resolveTheme(mode, prefersDark)).toBe(expected)
  })
})

describe('applyTheme', () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme
    document.head.innerHTML = ''
  })

  it('sets data-theme and the browser theme color', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#FFF4E2">'
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#1A1612')
  })
})

describe('settings store', () => {
  it('defaults to system theme and normal speed, and persists changes', () => {
    expect(useSettings.getState().themeMode).toBe('system')
    expect(useSettings.getState().speed).toBe('normal')
    useSettings.getState().setThemeMode('dark')
    useSettings.getState().setSpeed('fast')
    const saved = JSON.parse(localStorage.getItem('qc-settings') ?? '{}')
    expect(saved.state).toMatchObject({ themeMode: 'dark', speed: 'fast' })
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/theme/theme.test.ts`
Expected: FAIL, `Failed to resolve import "./theme"`.

- [ ] **Step 3: Create `src/store/settings-store.ts`**

```ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Speed = 'slow' | 'normal' | 'fast'

/** TwistyPlayer tempoScale for each speed setting. */
export const SPEED_TEMPO: Record<Speed, number> = { slow: 0.6, normal: 1, fast: 1.8 }

export const SETTINGS_STORAGE_KEY = 'qc-settings'

type SettingsState = {
  themeMode: ThemeMode
  speed: Speed
  setThemeMode: (mode: ThemeMode) => void
  setSpeed: (speed: Speed) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      speed: 'normal',
      setThemeMode: (themeMode) => set({ themeMode }),
      setSpeed: (speed) => set({ speed }),
    }),
    { name: SETTINGS_STORAGE_KEY },
  ),
)
```

- [ ] **Step 4: Create `src/theme/theme.ts`**

```ts
import type { ThemeMode } from '../store/settings-store'

export type ResolvedTheme = 'light' | 'dark'

export const THEME_COLOR: Record<ResolvedTheme, string> = { light: '#FFF4E2', dark: '#1A1612' }

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return prefersDark ? 'dark' : 'light'
  return mode
}

export function applyTheme(theme: ResolvedTheme, doc: Document = document): void {
  doc.documentElement.dataset.theme = theme
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}
```

- [ ] **Step 5: Create `src/theme/useThemeSync.ts`**

```ts
import { useEffect } from 'react'
import { useSettings } from '../store/settings-store'
import { applyTheme, resolveTheme } from './theme'

/** Applies the chosen theme and follows the device setting while in "system" mode. */
export function useThemeSync(): void {
  const mode = useSettings((s) => s.themeMode)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => applyTheme(resolveTheme(mode, mq.matches))
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [mode])
}
```

- [ ] **Step 6: Add the boot script to `index.html`** so the first paint already has the right theme. Insert inside `<head>`, after `<title>`:

```html
    <script>
      (function () {
        try {
          var saved = JSON.parse(localStorage.getItem('qc-settings') || 'null');
          var mode = (saved && saved.state && saved.state.themeMode) || 'system';
          var dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
          document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        } catch (e) {
          document.documentElement.dataset.theme = 'light';
        }
      })();
    </script>
```

- [ ] **Step 7: Run the tests**

Run: `npx vitest run src/theme`
Expected: PASS (all theme and contrast tests).

- [ ] **Step 8: Commit**

```bash
git add index.html src/store src/theme
git commit -m "feat: add settings store and light/dark theme switching"
```

---

### Task 4: Internationalisation (English + Vietnamese)

**Files:**
- Create: `src/i18n/locales/en.ts`, `src/i18n/locales/vi.ts`, `src/i18n/index.ts`
- Modify: `src/main.tsx` (import i18n)
- Test: `src/i18n/i18n.test.ts`

All strings used by later tasks are defined here, so later tasks don't edit these files.

- [ ] **Step 1: Write the failing test `src/i18n/i18n.test.ts`**

```ts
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
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/i18n`
Expected: FAIL, `Failed to resolve import "./index"`.

- [ ] **Step 3: Create `src/i18n/locales/en.ts`**

```ts
export const en = {
  app: {
    name: 'QuikCube',
    skipToContent: 'Skip to main content',
    loading: 'Loading…',
  },
  nav: {
    label: 'Main',
    solve: 'Solve',
    timer: 'Timer',
    history: 'History',
    settings: 'Settings',
  },
  home: {
    title: 'Solve your cube, one move at a time',
    lead: 'Tell QuikCube what your cube looks like, then follow the moves on a 3D cube. No experience needed.',
    start: 'Solve my cube',
    startHint: 'You’ll enter your cube’s colors by hand. Camera scanning is coming soon.',
    timerLink: 'Solve timer',
    historyLink: 'Past solves',
  },
  soon: {
    title: 'Coming soon',
    timer: 'A hands-free timer that stops when your cube is solved. You’ll be able to hide the time until you finish.',
    history: 'Your past solves will show up here.',
    back: 'Back to Solve',
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    theme: 'Theme',
    themeSystem: 'Match device',
    themeLight: 'Light',
    themeDark: 'Dark',
    speed: 'Move animation speed',
    speedSlow: 'Slow',
    speedNormal: 'Normal',
    speedFast: 'Fast',
  },
  languages: {
    en: 'English',
    vi: 'Tiếng Việt',
  },
  colors: {
    W: 'white',
    Y: 'yellow',
    R: 'red',
    O: 'orange',
    B: 'blue',
    G: 'green',
    empty: 'blank',
  },
  faces: {
    U: 'Top',
    D: 'Bottom',
    F: 'Front',
    B: 'Back',
    L: 'Left',
    R: 'Right',
  },
  enter: {
    title: 'Enter your cube’s colors',
    lead: 'Hold your cube with the white center on top and the green center facing you. Pick a color, then tap stickers to paint them.',
    exit: 'Exit',
    palette: 'Paint color',
    faceTabs: 'Faces',
    faceGrid: '{{face}} face',
    stickerLabel: 'Row {{row}}, column {{col}}: {{color}}',
    centerLabel: 'Center, always {{color}}',
    hint: {
      F: 'Green center facing you, white center on top.',
      R: 'Turn the whole cube so the red center faces you. White stays on top.',
      B: 'Turn it again so the blue center faces you. White stays on top.',
      L: 'Turn it again so the orange center faces you. White stays on top.',
      U: 'Green facing you, then tip the top toward you so white faces you. Green is now at the bottom.',
      D: 'Green facing you, then tip the bottom up toward you so yellow faces you. Green is now at the top.',
    },
    overview: 'Whole cube',
    clear: 'Clear all',
    clearConfirmTitle: 'Clear all colors?',
    clearConfirmBody: 'The centers stay. Every other sticker goes back to blank.',
    clearConfirmYes: 'Clear all',
    clearConfirmNo: 'Keep them',
    solve: 'Solve it',
    solving: 'Working out the moves…',
    ready: 'Looks like a real cube. Ready to solve!',
    alreadySolved: 'This cube is already solved. Scramble it and enter the new colors.',
    solverFailed: 'Something went wrong while solving. Please try again.',
  },
  errors: {
    empty: '{{n}} stickers are still blank. Pick a color, then tap the blank stickers.',
    count: 'There are {{n}} {{color}} stickers, but a cube has exactly 9 of each color.',
    centers: 'Two centers have the same color. Every face has a different center.',
    badPiece: 'Some stickers make a piece that can’t exist, like white next to yellow. Check the highlighted stickers.',
    duplicatePiece: 'Two pieces have exactly the same colors. Check the highlighted stickers.',
    twist: 'One corner looks twisted. Check that each corner’s colors go around it in the right order.',
    flip: 'One edge looks flipped. Check that each edge’s two colors are the right way round.',
    parity: 'Two pieces look swapped. Check that each face was entered from the right side, top up.',
  },
  solve: {
    exit: 'Exit',
    exitConfirmTitle: 'Leave this solve?',
    exitConfirmBody: 'You’ll lose your place in the moves.',
    exitConfirmYes: 'Leave',
    exitConfirmNo: 'Keep solving',
    progress: 'Move {{current}} of {{total}}',
    progressLabel: 'Solve progress',
    cubeLabel: '3D cube showing the current move',
    back: 'Back',
    replay: 'Replay',
    next: 'Next',
    done: 'Done',
    autoplay: 'Auto-play',
    keyboardHint: 'Tip: press Space or → for the next move, ← to go back.',
  },
  solved: {
    title: 'Solved!',
    moves: 'Moves',
    time: 'Time',
    again: 'Solve another',
    home: 'Home',
  },
  moves: {
    U: 'Turn the top layer to the left',
    Ui: 'Turn the top layer to the right',
    U2: 'Turn the top layer halfway around (two turns)',
    D: 'Turn the bottom layer to the right',
    Di: 'Turn the bottom layer to the left',
    D2: 'Turn the bottom layer halfway around (two turns)',
    R: 'Turn the right side up, away from you',
    Ri: 'Turn the right side down, toward you',
    R2: 'Turn the right side halfway around (two turns)',
    L: 'Turn the left side down, toward you',
    Li: 'Turn the left side up, away from you',
    L2: 'Turn the left side halfway around (two turns)',
    F: 'Turn the front face clockwise',
    Fi: 'Turn the front face counterclockwise',
    F2: 'Turn the front face halfway around (two turns)',
    B: 'Turn the back face so its top moves to the left',
    Bi: 'Turn the back face so its top moves to the right',
    B2: 'Turn the back face halfway around (two turns)',
  },
}

export type Messages = typeof en
```

- [ ] **Step 4: Create `src/i18n/locales/vi.ts`**

```ts
import type { Messages } from './en'

export const vi: Messages = {
  app: {
    name: 'QuikCube',
    skipToContent: 'Chuyển đến nội dung chính',
    loading: 'Đang tải…',
  },
  nav: {
    label: 'Điều hướng chính',
    solve: 'Giải',
    timer: 'Bấm giờ',
    history: 'Lịch sử',
    settings: 'Cài đặt',
  },
  home: {
    title: 'Giải khối Rubik, từng bước một',
    lead: 'Cho QuikCube biết khối Rubik của bạn trông thế nào, rồi làm theo từng bước xoay trên khối 3D. Không cần kinh nghiệm.',
    start: 'Giải khối của tôi',
    startHint: 'Bạn sẽ nhập màu của khối bằng tay. Tính năng quét bằng camera sắp ra mắt.',
    timerLink: 'Đồng hồ bấm giờ',
    historyLink: 'Các lần giải trước',
  },
  soon: {
    title: 'Sắp ra mắt',
    timer: 'Đồng hồ bấm giờ rảnh tay, tự dừng khi khối Rubik được giải xong. Bạn sẽ có thể ẩn thời gian cho đến khi giải xong.',
    history: 'Các lần giải của bạn sẽ hiện ở đây.',
    back: 'Quay lại Giải',
  },
  settings: {
    title: 'Cài đặt',
    language: 'Ngôn ngữ',
    theme: 'Giao diện',
    themeSystem: 'Theo thiết bị',
    themeLight: 'Sáng',
    themeDark: 'Tối',
    speed: 'Tốc độ hoạt ảnh',
    speedSlow: 'Chậm',
    speedNormal: 'Vừa',
    speedFast: 'Nhanh',
  },
  languages: {
    en: 'English',
    vi: 'Tiếng Việt',
  },
  colors: {
    W: 'trắng',
    Y: 'vàng',
    R: 'đỏ',
    O: 'cam',
    B: 'xanh dương',
    G: 'xanh lá',
    empty: 'trống',
  },
  faces: {
    U: 'Trên',
    D: 'Dưới',
    F: 'Trước',
    B: 'Sau',
    L: 'Trái',
    R: 'Phải',
  },
  enter: {
    title: 'Nhập màu khối Rubik của bạn',
    lead: 'Cầm khối với tâm trắng ở trên và tâm xanh lá hướng về phía bạn. Chọn một màu, rồi chạm vào các ô để tô.',
    exit: 'Thoát',
    palette: 'Màu tô',
    faceTabs: 'Các mặt',
    faceGrid: 'Mặt {{face}}',
    stickerLabel: 'Hàng {{row}}, cột {{col}}: {{color}}',
    centerLabel: 'Ô giữa, luôn là màu {{color}}',
    hint: {
      F: 'Tâm xanh lá hướng về phía bạn, tâm trắng ở trên.',
      R: 'Xoay cả khối để tâm đỏ hướng về phía bạn. Trắng vẫn ở trên.',
      B: 'Xoay tiếp để tâm xanh dương hướng về phía bạn. Trắng vẫn ở trên.',
      L: 'Xoay tiếp để tâm cam hướng về phía bạn. Trắng vẫn ở trên.',
      U: 'Để xanh lá hướng về phía bạn, rồi nghiêng mặt trên về phía bạn cho đến khi thấy mặt trắng. Lúc này xanh lá ở dưới.',
      D: 'Để xanh lá hướng về phía bạn, rồi nghiêng mặt dưới lên về phía bạn cho đến khi thấy mặt vàng. Lúc này xanh lá ở trên.',
    },
    overview: 'Toàn bộ khối',
    clear: 'Xóa hết',
    clearConfirmTitle: 'Xóa tất cả màu đã tô?',
    clearConfirmBody: 'Các ô giữa được giữ nguyên. Các ô khác sẽ trở về trống.',
    clearConfirmYes: 'Xóa hết',
    clearConfirmNo: 'Giữ lại',
    solve: 'Giải ngay',
    solving: 'Đang tìm cách giải…',
    ready: 'Trông giống một khối Rubik thật. Sẵn sàng giải!',
    alreadySolved: 'Khối này đã được giải rồi. Hãy xáo trộn và nhập lại màu mới.',
    solverFailed: 'Đã có lỗi khi giải. Vui lòng thử lại.',
  },
  errors: {
    empty: 'Còn {{n}} ô trống. Chọn một màu, rồi chạm vào các ô trống.',
    count: 'Có {{n}} ô màu {{color}}, nhưng mỗi màu chỉ có đúng 9 ô.',
    centers: 'Có hai ô giữa cùng màu. Mỗi mặt có một màu giữa khác nhau.',
    badPiece: 'Một số ô tạo thành mảnh không thể có, ví dụ trắng cạnh vàng. Hãy kiểm tra các ô được đánh dấu.',
    duplicatePiece: 'Có hai mảnh giống hệt nhau về màu. Hãy kiểm tra các ô được đánh dấu.',
    twist: 'Có một góc bị xoay sai. Hãy kiểm tra thứ tự màu quanh mỗi góc.',
    flip: 'Có một cạnh bị lật. Hãy kiểm tra hai màu của mỗi cạnh có đúng chiều không.',
    parity: 'Có hai mảnh bị đổi chỗ. Hãy kiểm tra mỗi mặt đã được nhập đúng hướng, mặt trên ở trên.',
  },
  solve: {
    exit: 'Thoát',
    exitConfirmTitle: 'Rời khỏi lần giải này?',
    exitConfirmBody: 'Bạn sẽ mất vị trí đang làm trong các bước.',
    exitConfirmYes: 'Rời đi',
    exitConfirmNo: 'Tiếp tục giải',
    progress: 'Bước {{current}} / {{total}}',
    progressLabel: 'Tiến độ giải',
    cubeLabel: 'Khối Rubik 3D đang minh họa bước xoay hiện tại',
    back: 'Lùi',
    replay: 'Xem lại',
    next: 'Tiếp',
    done: 'Xong',
    autoplay: 'Tự động chạy',
    keyboardHint: 'Mẹo: nhấn Space hoặc → để sang bước tiếp, ← để lùi lại.',
  },
  solved: {
    title: 'Đã giải xong!',
    moves: 'Số bước',
    time: 'Thời gian',
    again: 'Giải khối khác',
    home: 'Trang chủ',
  },
  moves: {
    U: 'Xoay tầng trên cùng sang trái',
    Ui: 'Xoay tầng trên cùng sang phải',
    U2: 'Xoay tầng trên cùng nửa vòng (hai lần)',
    D: 'Xoay tầng dưới cùng sang phải',
    Di: 'Xoay tầng dưới cùng sang trái',
    D2: 'Xoay tầng dưới cùng nửa vòng (hai lần)',
    R: 'Xoay mặt phải lên trên, ra xa bạn',
    Ri: 'Xoay mặt phải xuống dưới, về phía bạn',
    R2: 'Xoay mặt phải nửa vòng (hai lần)',
    L: 'Xoay mặt trái xuống dưới, về phía bạn',
    Li: 'Xoay mặt trái lên trên, ra xa bạn',
    L2: 'Xoay mặt trái nửa vòng (hai lần)',
    F: 'Xoay mặt trước theo chiều kim đồng hồ',
    Fi: 'Xoay mặt trước ngược chiều kim đồng hồ',
    F2: 'Xoay mặt trước nửa vòng (hai lần)',
    B: 'Xoay mặt sau để mép trên đi sang trái',
    Bi: 'Xoay mặt sau để mép trên đi sang phải',
    B2: 'Xoay mặt sau nửa vòng (hai lần)',
  },
}
```

Have a native Vietnamese speaker proofread `vi.ts` before launch (phase 5); the strings above are a first pass.

- [ ] **Step 5: Create `src/i18n/index.ts`**

```ts
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { en } from './locales/en'
import { vi } from './locales/vi'

export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng
})

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, vi: { translation: vi } },
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    load: 'languageOnly',
    initAsync: false,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'qc-lang',
      caches: ['localStorage'],
    },
  })

export default i18n
```

- [ ] **Step 6: Import i18n in `src/main.tsx`.** Full file:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/baloo-2'
import '@fontsource-variable/nunito'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './i18n'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 7: Run tests and typecheck**

Run: `npx vitest run src/i18n && npm run typecheck`
Expected: PASS (3 tests); typecheck clean. A missing or extra key in `vi.ts` is a type error, so typecheck guards key parity.

- [ ] **Step 8: Commit**

```bash
git add src/i18n src/main.tsx
git commit -m "feat: add English and Vietnamese translations with i18next"
```

---

### Task 5: Components, app shell, Home, Settings, routing

**Files:**
- Create: `src/components/Button.tsx`, `src/components/AppShell.tsx`, `src/components/FocusLayout.tsx`, `src/components/ConfirmDialog.tsx`, `src/components/ChoiceGroup.tsx`, `src/components/CubeBadge.tsx`
- Create: `src/screens/Home.tsx`, `src/screens/ComingSoon.tsx`, `src/screens/SettingsScreen.tsx`
- Create: `src/test/render.tsx`
- Modify: `src/App.tsx` (full replacement)
- Test: `src/App.test.tsx` (full replacement), `src/screens/SettingsScreen.test.tsx`

- [ ] **Step 1: Create the test helper `src/test/render.tsx`**

```tsx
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
```

- [ ] **Step 2: Replace `src/App.test.tsx` with the failing routing tests**

```tsx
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
```

- [ ] **Step 3: Create `src/screens/SettingsScreen.test.tsx`**

```tsx
import { screen } from '@testing-library/react'
import { Route } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import { renderAt } from '../test/render'
import { useSettings } from '../store/settings-store'

describe('SettingsScreen', () => {
  it('changes theme and speed', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    await user.click(screen.getByLabelText('Dark'))
    expect(useSettings.getState().themeMode).toBe('dark')
    await user.click(screen.getByLabelText('Fast'))
    expect(useSettings.getState().speed).toBe('fast')
  })

  it('switches the interface to Vietnamese', async () => {
    const { user } = renderAt('/settings', <Route path="/settings" element={<SettingsScreen />} />)
    await user.click(screen.getByLabelText('Tiếng Việt'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Cài đặt' })).toBeInTheDocument()
  })
})
```

- [ ] **Step 4: Run them to make sure they fail**

Run: `npx vitest run src/App.test.tsx src/screens`
Expected: FAIL, `appRoutes` is not exported / `./SettingsScreen` can't be resolved.

- [ ] **Step 5: Create `src/components/Button.tsx`**

The primary button's "physical click" is a 2.5px ink border plus a 2.5px solid (not blurred) ink offset below it, which together read as the spec's 5px bottom edge. On press, the button moves down 2.5px and the offset disappears. Only `transform` animates, so nothing around it shifts.

```tsx
import type { ButtonHTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

const BASE =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-button border-[2.5px] px-5 py-2 font-heading text-lg font-bold leading-none select-none transition-transform duration-150 ease-out disabled:opacity-45'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-ink bg-accent text-on-accent shadow-[0_2.5px_0_var(--qc-ink)] active:translate-y-[2.5px] active:shadow-none',
  secondary:
    'border-ink bg-surface text-ink shadow-[0_2.5px_0_var(--qc-ink)] active:translate-y-[2.5px] active:shadow-none',
  ghost: 'border-transparent bg-transparent text-ink underline-offset-4 hover:underline',
}

export function buttonClass(variant: ButtonVariant = 'primary', extra = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`.trim()
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />
}

type ButtonLinkProps = LinkProps & { variant?: ButtonVariant; className?: string }

export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, className)} {...props} />
}
```

- [ ] **Step 6: Create `src/components/AppShell.tsx`**

One `<nav>` element: fixed to the bottom on phones, sitting in the header from 1024px up.

```tsx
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
```

- [ ] **Step 7: Create `src/components/FocusLayout.tsx`** (no nav, for the enter → solve flow)

```tsx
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
```

- [ ] **Step 8: Create `src/components/ConfirmDialog.tsx`**

```tsx
import { useEffect, useId, useRef } from 'react'
import { buttonClass } from './Button'

type ConfirmDialogProps = {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Small modal for "are you sure?" moments. The safe choice is primary and focused first. */
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const id = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="w-full max-w-sm rounded-card border-[2.5px] border-ink bg-surface p-5"
      >
        <h2 id={`${id}-title`} className="text-2xl">
          {title}
        </h2>
        <p id={`${id}-body`} className="mt-2 text-ink-muted">
          {body}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row-reverse">
          <button ref={cancelRef} type="button" className={buttonClass('primary')} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={buttonClass('secondary')} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 9: Create `src/components/ChoiceGroup.tsx`**

```tsx
type Option<T extends string> = { value: T; label: string }

type ChoiceGroupProps<T extends string> = {
  legend: string
  name: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
}

/** Radio buttons styled as chunky chips. Native inputs keep keyboard and screen-reader support. */
export function ChoiceGroup<T extends string>({ legend, name, options, value, onChange }: ChoiceGroupProps<T>) {
  return (
    <fieldset className="mt-8">
      <legend className="font-heading text-xl font-bold">{legend}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 items-center rounded-button border-[2.5px] border-ink bg-surface px-4 font-bold peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
```

- [ ] **Step 10: Create `src/components/CubeBadge.tsx`** (decorative)

```tsx
const SCRAMBLED = [
  'bg-sticker-r', 'bg-sticker-w', 'bg-sticker-g',
  'bg-sticker-y', 'bg-sticker-o', 'bg-sticker-b',
  'bg-sticker-g', 'bg-sticker-r', 'bg-sticker-y',
]
const SOLVED = Array(9).fill('bg-sticker-g')

export function CubeBadge({ solved = false, className = '' }: { solved?: boolean; className?: string }) {
  const stickers = solved ? SOLVED : SCRAMBLED
  return (
    <div
      aria-hidden="true"
      className={`grid aspect-square rotate-[-4deg] grid-cols-3 gap-1.5 rounded-card border-[2.5px] border-ink bg-cube-body p-1.5 ${className}`}
    >
      {stickers.map((cls, i) => (
        <span key={i} className={`rounded-[10px] ${cls}`} />
      ))}
    </div>
  )
}
```

- [ ] **Step 11: Create `src/screens/Home.tsx`**

```tsx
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
```

- [ ] **Step 12: Create `src/screens/ComingSoon.tsx`**

```tsx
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
```

- [ ] **Step 13: Create `src/screens/SettingsScreen.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { SUPPORTED_LANGUAGES, type Language } from '../i18n'
import { useSettings, type Speed, type ThemeMode } from '../store/settings-store'

export function SettingsScreen() {
  const { t, i18n } = useTranslation()
  const themeMode = useSettings((s) => s.themeMode)
  const setThemeMode = useSettings((s) => s.setThemeMode)
  const speed = useSettings((s) => s.speed)
  const setSpeed = useSettings((s) => s.setSpeed)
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
    </section>
  )
}
```

- [ ] **Step 14: Replace `src/App.tsx`**

```tsx
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { ComingSoon } from './screens/ComingSoon'
import { Home } from './screens/Home'
import { SettingsScreen } from './screens/SettingsScreen'
import { useThemeSync } from './theme/useThemeSync'

export const appRoutes = (
  <>
    <Route element={<AppShell />}>
      <Route index element={<Home />} />
      <Route path="timer" element={<ComingSoon kind="timer" />} />
      <Route path="history" element={<ComingSoon kind="history" />} />
      <Route path="settings" element={<SettingsScreen />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export default function App() {
  useThemeSync()
  return (
    <BrowserRouter>
      <Routes>{appRoutes}</Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 15: Run tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: all tests PASS; typecheck clean.

- [ ] **Step 16: Look at it in a browser**

Run: `npm run dev`, open `http://localhost:5173`.
Check: cream page, chunky orange "Solve my cube" button that dips when pressed, decorative cube. Resize to 375px wide: nav sits at the bottom with icons and labels; at ≥1024px it moves into the header. Settings → Dark turns the page charcoal; Tiếng Việt switches every label, including the nav. Tab through: a blue focus ring shows on every control and "Skip to main content" appears first. Stop the server.

- [ ] **Step 17: Commit**

```bash
git add src
git commit -m "feat: add app shell, navigation, home and settings screens"
```

---

### Task 6: Design system master file

**Files:**
- Create: `design-system/MASTER.md`

- [ ] **Step 1: Create `design-system/MASTER.md`**

```markdown
# QuikCube design system: Toy box

Global source of truth for UI work. Page-specific overrides go in `design-system/pages/<page>.md` and win over this file.

## Main rule
Cube colors belong to the cube. The interface uses cream, ink, and one accent (cube orange), so stickers are always the most colorful thing on screen.

## Color tokens
Defined once in `src/index.css`, used through Tailwind (`bg-surface`, `text-ink-muted` …). Never write hex in components.

| Token | Light | Dark | Use |
|---|---|---|---|
| bg | #FFF4E2 | #1A1612 | Page |
| surface | #FFFBF3 | #251F19 | Cards, sheets, nav bar |
| ink | #1F1A14 | #FFF4E2 | Text, outlines |
| ink-muted | #6B5E50 | #C9BBA8 | Secondary text |
| accent | #FF6A13 | #FF7A2B | Primary button, progress, selected chip |
| on-accent | #1F1A14 | #1A1612 | Text on accent (never white) |
| accent-soft | #FFE3CC | #3A2A1C | Active nav pill, selected palette color |
| focus | #0051BA | #6FA8FF | Focus rings |
| success | #00754A | #4CD39A | "Ready" messages |
| danger | #C8102E | #FF6B7D | Errors, flagged stickers |

Stickers: W #F4F2EC, Y #FFD500, R #C8102E, O #FF5800, B #0051BA, G #009E60. Cube body #1F1A14 in both themes. Sticker letters: ink on W/Y/O/G, white on R/B (all ≥4.5:1).

Contrast is tested in `src/theme/contrast.test.ts`. Add a pair there whenever a new text/background combination appears.

## Type
- Headings: Baloo 2, 700. h1 36–48px, h2 20–24px.
- Body: Nunito, 16px minimum, line-height 1.55. Paragraphs max ~65 characters (`max-w-prose`).
- Numbers (move counts, times, notation): JetBrains Mono.
- All three fonts include Vietnamese. Check any new font for the Vietnamese subset first.

## Shape
- Outlines: 2.5px ink. Cards: 18px radius (`rounded-card`). Buttons and chips: 12px (`rounded-button`).
- Primary / secondary button: 2.5px border + 2.5px solid ink offset below (`shadow-[0_2.5px_0_var(--qc-ink)]`). Pressed: `translate-y-[2.5px]`, offset removed.
- No gradients, no blurred shadows, no glass effects.
- Icons: Lucide only, stroke 2.25–2.5, 20–24px, always `aria-hidden` next to a text label. No emoji as icons.

## Layout
- Mobile first. Breakpoints: 640 (sm), 768 (md), 1024 (lg: nav moves to the top bar).
- Content max width 64rem (`max-w-5xl`). Page padding 16px.
- Touch targets ≥44px (`min-h-11`), main buttons 48px (`min-h-12`), gaps ≥8px.
- Bottom nav: 4 items, icon + label, respects the safe area.
- The solve flow (enter colors → guided solve → solved) hides the nav and always shows a way out.

## Motion
- 150–300ms, ease-out. Only animate transform and opacity.
- One celebration on the Solved screen (`motion-safe:animate-pop`).
- `prefers-reduced-motion`: CSS animations are cut to ~0ms globally; the 3D cube jumps to the end of each move instead of animating.

## Accessibility
- Visible 3px focus ring in `focus` color on everything interactive.
- Never color alone: stickers show letters, errors have an icon and text, selected states also change fill.
- Form controls are native (radio, checkbox, button) with visible labels.
- Move captions are announced through an `aria-live="polite"` region.
- Dialogs: focus the safe choice first, Escape closes.

## Anti-patterns
Indigo/purple "AI" palettes, gradient buttons, glassmorphism, emoji icons, white text on orange, hover-only actions, placeholder-only labels, layouts that shift when a button is pressed.
```

- [ ] **Step 2: Commit**

```bash
git add design-system
git commit -m "docs: add Toy box design system master file"
```

---

### Task 7: Cube model: types, colors, sticker/facelet conversion

**Files:**
- Create: `src/cube/types.ts`, `src/cube/colors.ts`, `src/cube/state.ts`
- Test: `src/cube/state.test.ts`, `src/cube/colors.test.ts`

Facelet order follows Kociemba/cubejs: faces U, R, F, D, L, B, 9 stickers each, read row by row as laid out on the unfolded net (U above F; L F R B in a row; D below F). Centers are indices 4, 13, 22, 31, 40, 49.

- [ ] **Step 1: Write the failing tests**

`src/cube/state.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { SOLVED_FACELETS } from './types'
import {
  countFilled,
  emptyStickers,
  faceletsToStickers,
  isCenter,
  parseStickerParam,
  solvedStickers,
  stickersToFacelets,
  stickersToParam,
} from './state'

const SCRAMBLED_PARAM = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB' // R U F' from solved

describe('cube state', () => {
  it('empty stickers have only the six default centers', () => {
    const s = emptyStickers()
    expect(s).toHaveLength(54)
    expect(s.filter((c) => c !== null)).toEqual(['W', 'R', 'G', 'Y', 'O', 'B'])
    expect(isCenter(4)).toBe(true)
    expect(isCenter(5)).toBe(false)
  })

  it('maps solved stickers to the solved facelet string and back', () => {
    expect(stickersToFacelets(solvedStickers())).toBe(SOLVED_FACELETS)
    expect(faceletsToStickers(SOLVED_FACELETS)).toEqual(solvedStickers())
  })

  it('maps colors through the centers, so any color scheme works', () => {
    const swapped = solvedStickers().map((c) => (c === 'W' ? 'Y' : c === 'Y' ? 'W' : c))
    expect(stickersToFacelets(swapped)).toBe(SOLVED_FACELETS)
  })

  it('returns null when two centers share a color', () => {
    const s = solvedStickers()
    s[4] = 'Y'
    expect(stickersToFacelets(s)).toBeNull()
  })

  it('round-trips the URL parameter, including blanks', () => {
    const parsed = parseStickerParam(SCRAMBLED_PARAM)
    expect(parsed).not.toBeNull()
    expect(stickersToParam(parsed!)).toBe(SCRAMBLED_PARAM)
    expect(stickersToParam(emptyStickers())).toBe(
      '----W--------R--------G--------Y--------O--------B----',
    )
  })

  it('rejects bad URL parameters', () => {
    expect(parseStickerParam('WWW')).toBeNull()
    expect(parseStickerParam(SCRAMBLED_PARAM.replace(/^W/, 'X'))).toBeNull()
    const wrongCenter = SCRAMBLED_PARAM.slice(0, 4) + 'Y' + SCRAMBLED_PARAM.slice(5)
    expect(parseStickerParam(wrongCenter)).toBeNull()
  })

  it('counts filled stickers on a face', () => {
    const s = emptyStickers()
    expect(countFilled(s, 'F')).toBe(1)
    s[18] = 'R'
    expect(countFilled(s, 'F')).toBe(2)
  })
})
```

`src/cube/colors.test.ts`:

```ts
import { expect, it } from 'vitest'
import { COLORS } from './types'
import { STICKER_HEX, STICKER_TEXT_HEX } from './colors'
import { contrastRatio } from '../theme/contrast'

it.each(COLORS)('sticker letter on %s is at least 4.5:1', (c) => {
  expect(contrastRatio(STICKER_TEXT_HEX[c], STICKER_HEX[c])).toBeGreaterThanOrEqual(4.5)
})
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run src/cube`
Expected: FAIL, `Failed to resolve import "./types"`.

- [ ] **Step 3: Create `src/cube/types.ts`**

```ts
export const COLORS = ['W', 'Y', 'R', 'O', 'B', 'G'] as const
export type Color = (typeof COLORS)[number]

/** A sticker in the editor: a color, or null while still blank. */
export type Sticker = Color | null

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const
export type Face = (typeof FACES)[number]

export const FACE_BASE: Record<Face, number> = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 }
export const CENTER_INDEX: Record<Face, number> = { U: 4, R: 13, F: 22, D: 31, L: 40, B: 49 }

/** Hand-entry scheme: white on top, green in front. Matches TwistyPlayer's default orientation. */
export const DEFAULT_CENTERS: Record<Face, Color> = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }

export const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'
```

- [ ] **Step 4: Create `src/cube/colors.ts`**

```ts
import type { Color } from './types'

export const STICKER_HEX: Record<Color, string> = {
  W: '#F4F2EC',
  Y: '#FFD500',
  R: '#C8102E',
  O: '#FF5800',
  B: '#0051BA',
  G: '#009E60',
}

/** Letter color on each sticker, chosen for ≥4.5:1 contrast. */
export const STICKER_TEXT_HEX: Record<Color, string> = {
  W: '#1F1A14',
  Y: '#1F1A14',
  R: '#FFFFFF',
  O: '#1F1A14',
  B: '#FFFFFF',
  G: '#1F1A14',
}
```

- [ ] **Step 5: Create `src/cube/state.ts`**

```ts
import {
  CENTER_INDEX,
  COLORS,
  DEFAULT_CENTERS,
  FACE_BASE,
  FACES,
  type Color,
  type Face,
  type Sticker,
} from './types'

export function isCenter(index: number): boolean {
  return index % 9 === 4
}

export function emptyStickers(): Sticker[] {
  const stickers: Sticker[] = Array(54).fill(null)
  for (const face of FACES) stickers[CENTER_INDEX[face]] = DEFAULT_CENTERS[face]
  return stickers
}

export function solvedStickers(): Color[] {
  return FACES.flatMap((face) => Array<Color>(9).fill(DEFAULT_CENTERS[face]))
}

/** Turns 54 colors into a facelet string by matching each color to the face whose center has it. */
export function stickersToFacelets(stickers: readonly Color[]): string | null {
  const faceOfColor = new Map<Color, Face>()
  for (const face of FACES) faceOfColor.set(stickers[CENTER_INDEX[face]], face)
  if (faceOfColor.size !== 6) return null
  return stickers.map((c) => faceOfColor.get(c)!).join('')
}

export function faceletsToStickers(facelets: string, centers: Record<Face, Color> = DEFAULT_CENTERS): Color[] {
  return [...facelets].map((f) => centers[f as Face])
}

const PARAM_PATTERN = new RegExp(`^[${COLORS.join('')}-]{54}$`)

/** Parses `?state=` (54 chars of W Y R O B G or "-" for blank). Centers must match the default scheme. */
export function parseStickerParam(value: string): Sticker[] | null {
  if (!PARAM_PATTERN.test(value)) return null
  const stickers = [...value].map((ch) => (ch === '-' ? null : (ch as Color)))
  for (const face of FACES) {
    if (stickers[CENTER_INDEX[face]] !== DEFAULT_CENTERS[face]) return null
  }
  return stickers
}

export function stickersToParam(stickers: readonly Sticker[]): string {
  return stickers.map((s) => s ?? '-').join('')
}

export function countFilled(stickers: readonly Sticker[], face: Face): number {
  const base = FACE_BASE[face]
  return stickers.slice(base, base + 9).filter((s) => s !== null).length
}
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run src/cube`
Expected: PASS (7 state tests + 6 color tests).

- [ ] **Step 7: Commit**

```bash
git add src/cube
git commit -m "feat: add cube sticker model and facelet conversion"
```

---

### Task 8: Cube validation with plain-language errors

**Files:**
- Create: `src/types/cubejs.d.ts`, `src/cube/facelets.ts`, `src/cube/validate.ts`
- Test: `src/cube/validate.test.ts`

The validator rebuilds the 8 corners and 12 edges from the facelets, then checks what a physical cube allows: each piece exists once, corner twists sum to a multiple of 3, edge flips sum to a multiple of 2, and corner and edge permutation parities match. Tests use `cubejs` to make real scrambles.

- [ ] **Step 1: Create `src/types/cubejs.d.ts`** (the package ships no types)

```ts
declare module 'cubejs' {
  export default class Cube {
    constructor()
    static fromString(facelets: string): Cube
    static random(): Cube
    static initSolver(): void
    static inverse(alg: string): string
    static scramble(): string
    asString(): string
    isSolved(): boolean
    move(alg: string): Cube
    solve(maxDepth?: number): string
  }
}
```

- [ ] **Step 2: Write the failing test `src/cube/validate.test.ts`**

```ts
// @vitest-environment node
import Cube from 'cubejs'
import { describe, expect, it } from 'vitest'
import { emptyStickers, faceletsToStickers, solvedStickers } from './state'
import { SOLVED_FACELETS, type Color } from './types'
import { checkPieces, validateStickers } from './validate'

/** Solved facelets with some positions overwritten. */
function solvedWith(changes: Record<number, string>): string {
  const f = [...SOLVED_FACELETS]
  for (const [i, v] of Object.entries(changes)) f[Number(i)] = v
  return f.join('')
}

describe('validateStickers', () => {
  it('accepts a solved cube', () => {
    expect(validateStickers(solvedStickers())).toEqual({ ok: true, facelets: SOLVED_FACELETS })
  })

  it('accepts real scrambles', () => {
    const facelets = new Cube().move("R U F' L2 D B'").asString()
    expect(validateStickers(faceletsToStickers(facelets))).toEqual({ ok: true, facelets })
  })

  it('accepts 200 random states', () => {
    for (let i = 0; i < 200; i++) {
      const facelets = Cube.random().asString()
      expect(validateStickers(faceletsToStickers(facelets)).ok).toBe(true)
    }
  })

  it('works with a non-standard color scheme (centers decide)', () => {
    const facelets = new Cube().move("R U F'").asString()
    const swapped = faceletsToStickers(facelets).map((c): Color => (c === 'W' ? 'Y' : c === 'Y' ? 'W' : c))
    expect(validateStickers(swapped)).toEqual({ ok: true, facelets })
  })

  it('reports blank stickers', () => {
    expect(validateStickers(emptyStickers())).toEqual({ ok: false, errors: [{ kind: 'empty', n: 48 }] })
  })

  it('reports wrong color counts', () => {
    const s = solvedStickers()
    s[9] = 'O'
    expect(validateStickers(s)).toEqual({
      ok: false,
      errors: [
        { kind: 'count', color: 'R', n: 8 },
        { kind: 'count', color: 'O', n: 10 },
      ],
    })
  })

  it('reports duplicate centers', () => {
    const s = solvedStickers()
    s[4] = 'Y'
    s[27] = 'W'
    expect(validateStickers(s)).toEqual({ ok: false, errors: [{ kind: 'centers' }] })
  })
})

describe('checkPieces', () => {
  it('finds a twisted corner', () => {
    expect(checkPieces(solvedWith({ 8: 'F', 9: 'U', 20: 'R' }))).toEqual([{ kind: 'twist' }])
  })

  it('finds a flipped edge', () => {
    expect(checkPieces(solvedWith({ 5: 'R', 10: 'U' }))).toEqual([{ kind: 'flip' }])
  })

  it('finds two swapped edges (parity)', () => {
    expect(checkPieces(solvedWith({ 10: 'F', 19: 'R' }))).toEqual([{ kind: 'parity' }])
  })

  it('finds pieces that cannot exist, with their stickers', () => {
    expect(checkPieces(solvedWith({ 8: 'D', 27: 'U' }))).toEqual([
      { kind: 'badPiece', stickers: [8, 9, 20, 27, 44, 24] },
    ])
  })

  it('finds duplicated pieces, with their stickers', () => {
    expect(checkPieces(solvedWith({ 36: 'R', 47: 'F', 23: 'B', 12: 'L' }))).toEqual([
      { kind: 'duplicatePiece', stickers: [8, 9, 20, 0, 36, 47, 23, 12, 50, 39] },
    ])
  })
})
```

- [ ] **Step 3: Run it to make sure it fails**

Run: `npx vitest run src/cube/validate.test.ts`
Expected: FAIL, `Failed to resolve import "./validate"`.

- [ ] **Step 4: Create `src/cube/facelets.ts`**

```ts
import type { Face } from './types'

/** Facelet indices of each corner position, listed clockwise starting from the U/D sticker. */
export const CORNER_FACELETS: readonly (readonly [number, number, number])[] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
]

/** The faces of each corner piece in the same order: URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB. */
export const CORNER_COLORS: readonly (readonly [Face, Face, Face])[] = [
  ['U', 'R', 'F'], ['U', 'F', 'L'], ['U', 'L', 'B'], ['U', 'B', 'R'],
  ['D', 'F', 'R'], ['D', 'L', 'F'], ['D', 'B', 'L'], ['D', 'R', 'B'],
]

/** Facelet indices of each edge position. */
export const EDGE_FACELETS: readonly (readonly [number, number])[] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
]

/** The faces of each edge piece: UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR. */
export const EDGE_COLORS: readonly (readonly [Face, Face])[] = [
  ['U', 'R'], ['U', 'F'], ['U', 'L'], ['U', 'B'], ['D', 'R'], ['D', 'F'],
  ['D', 'L'], ['D', 'B'], ['F', 'R'], ['F', 'L'], ['B', 'L'], ['B', 'R'],
]
```

- [ ] **Step 5: Create `src/cube/validate.ts`**

```ts
import { CORNER_COLORS, CORNER_FACELETS, EDGE_COLORS, EDGE_FACELETS } from './facelets'
import { stickersToFacelets } from './state'
import { COLORS, type Color, type Sticker } from './types'

export type ValidationError =
  | { kind: 'empty'; n: number }
  | { kind: 'count'; color: Color; n: number }
  | { kind: 'centers' }
  | { kind: 'badPiece'; stickers: number[] }
  | { kind: 'duplicatePiece'; stickers: number[] }
  | { kind: 'twist' }
  | { kind: 'flip' }
  | { kind: 'parity' }

export type ValidationResult = { ok: true; facelets: string } | { ok: false; errors: ValidationError[] }

export function validateStickers(stickers: readonly Sticker[]): ValidationResult {
  if (stickers.length !== 54) throw new Error('A cube has 54 stickers')

  const counts = new Map<Color, number>(COLORS.map((c) => [c, 0]))
  let empty = 0
  for (const s of stickers) {
    if (s === null) empty++
    else counts.set(s, counts.get(s)! + 1)
  }
  const countError = (color: Color): ValidationError => ({ kind: 'count', color, n: counts.get(color)! })

  if (empty > 0) {
    const tooMany = COLORS.filter((c) => counts.get(c)! > 9).map(countError)
    return { ok: false, errors: [{ kind: 'empty', n: empty }, ...tooMany] }
  }

  const wrongCounts = COLORS.filter((c) => counts.get(c) !== 9).map(countError)
  if (wrongCounts.length > 0) return { ok: false, errors: wrongCounts }

  const facelets = stickersToFacelets(stickers as Color[])
  if (!facelets) return { ok: false, errors: [{ kind: 'centers' }] }

  const pieceErrors = checkPieces(facelets)
  return pieceErrors.length > 0 ? { ok: false, errors: pieceErrors } : { ok: true, facelets }
}

/** Checks a facelet string (9 of each face letter, distinct centers) against cube physics. */
export function checkPieces(f: string): ValidationError[] {
  const bad: number[] = []

  const cp: number[] = []
  const co: number[] = []
  CORNER_FACELETS.forEach((pos, i) => {
    let ori = 0
    while (ori < 3 && f[pos[ori]] !== 'U' && f[pos[ori]] !== 'D') ori++
    const piece =
      ori === 3
        ? -1
        : CORNER_COLORS.findIndex(
            (c) => c[0] === f[pos[ori]] && c[1] === f[pos[(ori + 1) % 3]] && c[2] === f[pos[(ori + 2) % 3]],
          )
    if (piece === -1) bad.push(...pos)
    cp[i] = piece
    co[i] = ori
  })

  const ep: number[] = []
  const eo: number[] = []
  EDGE_FACELETS.forEach((pos, i) => {
    const a = f[pos[0]]
    const b = f[pos[1]]
    let piece = EDGE_COLORS.findIndex((c) => c[0] === a && c[1] === b)
    let flip = 0
    if (piece === -1) {
      piece = EDGE_COLORS.findIndex((c) => c[0] === b && c[1] === a)
      flip = 1
    }
    if (piece === -1) bad.push(...pos)
    ep[i] = piece
    eo[i] = flip
  })

  if (bad.length > 0) return [{ kind: 'badPiece', stickers: bad }]

  const duplicates = [...duplicateStickers(cp, CORNER_FACELETS), ...duplicateStickers(ep, EDGE_FACELETS)]
  if (duplicates.length > 0) return [{ kind: 'duplicatePiece', stickers: duplicates }]

  const errors: ValidationError[] = []
  if (sum(co) % 3 !== 0) errors.push({ kind: 'twist' })
  if (sum(eo) % 2 !== 0) errors.push({ kind: 'flip' })
  if (parity(cp) !== parity(ep)) errors.push({ kind: 'parity' })
  return errors
}

function duplicateStickers(perm: readonly number[], positions: readonly (readonly number[])[]): number[] {
  const out: number[] = []
  perm.forEach((piece, i) => {
    if (perm.indexOf(piece) !== perm.lastIndexOf(piece)) out.push(...positions[i])
  })
  return out
}

function sum(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0)
}

function parity(perm: readonly number[]): number {
  let inversions = 0
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) inversions++
  }
  return inversions % 2
}
```

- [ ] **Step 6: Run the tests**

Run: `npx vitest run src/cube`
Expected: PASS (all state, color and validation tests).

- [ ] **Step 7: Commit**

```bash
git add src/types src/cube
git commit -m "feat: validate cube states with twist, flip and parity checks"
```

---

### Task 9: Move notation helpers

**Files:**
- Create: `src/moves.ts`, `src/lib/format.ts`
- Test: `src/moves.test.ts`, `src/lib/format.test.ts`

- [ ] **Step 1: Write the failing tests**

`src/moves.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { en } from './i18n/locales/en'
import { vi } from './i18n/locales/vi'
import { ALL_MOVES, formatMove, invertMove, invertMoves, isMove, joinMoves, moveCaptionKey } from './moves'

describe('moves', () => {
  it('lists the 18 face moves', () => {
    expect(ALL_MOVES).toHaveLength(18)
    expect(ALL_MOVES.every(isMove)).toBe(true)
    expect(isMove('M')).toBe(false)
    expect(isMove("R2'")).toBe(false)
  })

  it('inverts single moves and sequences', () => {
    expect(invertMove('R')).toBe("R'")
    expect(invertMove("R'")).toBe('R')
    expect(invertMove('R2')).toBe('R2')
    expect(invertMoves(['R', "U2", "F'"])).toEqual(['F', 'U2', "R'"])
  })

  it('formats primes with the typographic prime sign', () => {
    expect(formatMove("R'")).toBe('R\u2032')
    expect(formatMove('U2')).toBe('U2')
  })

  it('joins moves, skipping empty parts', () => {
    expect(joinMoves('', 'R U', "F'")).toBe("R U F'")
    expect(joinMoves()).toBe('')
  })

  it('has a caption for every move in both languages', () => {
    for (const m of ALL_MOVES) {
      const key = moveCaptionKey(m).replace('moves.', '') as keyof typeof en.moves
      expect(en.moves[key], m).toBeTruthy()
      expect(vi.moves[key], m).toBeTruthy()
    }
    expect(() => moveCaptionKey('X')).toThrow('Unknown move: X')
  })
})
```

`src/lib/format.test.ts`:

```ts
import { expect, it } from 'vitest'
import { formatDuration } from './format'

it.each([
  [0, '0:00'],
  [4_400, '0:04'],
  [65_000, '1:05'],
  [3_599_000, '59:59'],
])('formats %i ms as %s', (ms, expected) => {
  expect(formatDuration(ms)).toBe(expected)
})
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run src/moves.test.ts src/lib`
Expected: FAIL, cannot resolve `./moves` and `./format`.

- [ ] **Step 3: Create `src/moves.ts`**

```ts
const MOVE_PATTERN = /^[URFDLB](2|')?$/

export const ALL_MOVES: readonly string[] = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap((f) => [f, `${f}'`, `${f}2`])

export function isMove(move: string): boolean {
  return MOVE_PATTERN.test(move)
}

export function invertMove(move: string): string {
  if (move.endsWith('2')) return move
  if (move.endsWith("'")) return move.slice(0, -1)
  return `${move}'`
}

export function invertMoves(moves: readonly string[]): string[] {
  return [...moves].reverse().map(invertMove)
}

/** Display form: R' → R′ (prime sign). */
export function formatMove(move: string): string {
  return move.replace("'", '\u2032')
}

/** i18n key for a move's caption: R → moves.R, R' → moves.Ri, R2 → moves.R2. */
export function moveCaptionKey(move: string): string {
  if (!isMove(move)) throw new Error(`Unknown move: ${move}`)
  return `moves.${move.replace("'", 'i')}`
}

export function joinMoves(...parts: string[]): string {
  return parts.filter(Boolean).join(' ')
}
```

- [ ] **Step 4: Create `src/lib/format.ts`**

```ts
/** 65000 → "1:05" */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/moves.test.ts src/lib`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/moves.ts src/moves.test.ts src/lib
git commit -m "feat: add move notation helpers and duration formatting"
```

---

### Task 10: Fastest solver (cubejs in a Web Worker)

**Files:**
- Create: `src/solver/kociemba.ts`, `src/solver/protocol.ts`, `src/solver/solver.worker.ts`, `src/solver/client.ts`
- Test: `src/solver/kociemba.test.ts`

The worker client isn't unit-tested (jsdom has no Worker); the end-to-end test in Task 15 covers it in a real browser.

- [ ] **Step 1: Write the failing test `src/solver/kociemba.test.ts`**

```ts
// @vitest-environment node
import Cube from 'cubejs'
import { beforeAll, describe, expect, it } from 'vitest'
import { checkPieces } from '../cube/validate'
import { SOLVED_FACELETS } from '../cube/types'
import { isMove } from '../moves'
import { initSolver, solveFacelets } from './kociemba'

const RUNS = Number(process.env.SOLVER_RUNS ?? 50)

describe('solveFacelets', () => {
  beforeAll(() => initSolver(), 60_000)

  it('returns no moves for a solved cube', () => {
    expect(solveFacelets(SOLVED_FACELETS)).toEqual([])
  })

  it('solves a known scramble', () => {
    const facelets = new Cube().move("R U F'").asString()
    const moves = solveFacelets(facelets)
    expect(moves.every(isMove)).toBe(true)
    expect(Cube.fromString(facelets).move(moves.join(' ')).isSolved()).toBe(true)
  })

  it(`solves ${RUNS} random cubes in 22 moves or fewer`, () => {
    for (let i = 0; i < RUNS; i++) {
      const facelets = Cube.random().asString()
      expect(checkPieces(facelets)).toEqual([])
      const moves = solveFacelets(facelets)
      expect(moves.length).toBeLessThanOrEqual(22)
      expect(Cube.fromString(facelets).move(moves.join(' ')).isSolved()).toBe(true)
    }
  }, 600_000)
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/solver`
Expected: FAIL, `Failed to resolve import "./kociemba"`.

- [ ] **Step 3: Create `src/solver/kociemba.ts`**

```ts
import Cube from 'cubejs'
import { isMove } from '../moves'

let initialized = false

/** Builds the solver's lookup tables (~1.5 s, once). */
export function initSolver(): void {
  if (initialized) return
  Cube.initSolver()
  initialized = true
}

/** Solves a validated facelet string. Returns [] for a solved cube. */
export function solveFacelets(facelets: string): string[] {
  initSolver()
  const cube = Cube.fromString(facelets)
  // cubejs returns a non-empty do-nothing sequence for a solved cube, so check first.
  if (cube.isSolved()) return []
  const moves = cube.solve().trim().split(/\s+/).filter(Boolean)
  const unknown = moves.find((m) => !isMove(m))
  if (unknown) throw new Error(`Solver returned an unknown move: ${unknown}`)
  return moves
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/solver`
Expected: PASS, 3 tests, about 5–10 s in total.

- [ ] **Step 5: Create `src/solver/protocol.ts`**

```ts
export type SolveRequest = { id: number; facelets: string }

export type SolveResponse =
  | { id: number; ok: true; moves: string[] }
  | { id: number; ok: false; error: string }
```

- [ ] **Step 6: Create `src/solver/solver.worker.ts`**

```ts
import { initSolver, solveFacelets } from './kociemba'
import type { SolveRequest, SolveResponse } from './protocol'

const ctx = self as unknown as {
  postMessage: (message: SolveResponse) => void
  onmessage: ((event: MessageEvent<SolveRequest>) => void) | null
}

ctx.onmessage = (event) => {
  const { id, facelets } = event.data
  try {
    initSolver()
    ctx.postMessage({ id, ok: true, moves: solveFacelets(facelets) })
  } catch (err) {
    ctx.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) })
  }
}
```

- [ ] **Step 7: Create `src/solver/client.ts`**

```ts
import { SOLVED_FACELETS } from '../cube/types'
import type { SolveRequest, SolveResponse } from './protocol'

type Pending = { resolve: (moves: string[]) => void; reject: (error: Error) => void }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<SolveResponse>) => {
    const p = pending.get(event.data.id)
    if (!p) return
    pending.delete(event.data.id)
    if (event.data.ok) p.resolve(event.data.moves)
    else p.reject(new Error(event.data.error))
  }
  worker.onerror = (event) => {
    for (const p of pending.values()) p.reject(new Error(event.message || 'Solver worker failed'))
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

/** Solves a validated facelet string off the main thread. */
export function solve(facelets: string): Promise<string[]> {
  const id = nextId++
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    const request: SolveRequest = { id, facelets }
    getWorker().postMessage(request)
  })
}

/** Builds the solver tables in the background so the first real solve is fast. */
export function warmUpSolver(): void {
  solve(SOLVED_FACELETS).catch(() => {})
}
```

- [ ] **Step 8: Typecheck, then check the worker bundles**

Run: `npm run typecheck && npm run build`
Expected: typecheck clean; build succeeds and lists a `solver.worker-*.js` asset under `dist/assets/`. If the build fails inside cubejs's `solve.js` (it uses `this.Cube || require('./cube')`), report the exact error before changing anything.

- [ ] **Step 9: Commit**

```bash
git add src/solver
git commit -m "feat: add Kociemba solver in a Web Worker"
```

---

### Task 11: Solve store

**Files:**
- Create: `src/store/solve-store.ts`
- Test: `src/store/solve-store.test.ts`

- [ ] **Step 1: Write the failing test `src/store/solve-store.test.ts`**

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyStickers } from '../cube/state'
import { useSolveStore } from './solve-store'

const store = () => useSolveStore.getState()

describe('solve store', () => {
  beforeEach(() => store().reset())

  it('starts with blank stickers and no solve', () => {
    expect(store().stickers).toEqual(emptyStickers())
    expect(store().moves).toEqual([])
  })

  it('paints stickers but never centers', () => {
    store().paint(0, 'R')
    store().paint(4, 'Y')
    expect(store().stickers[0]).toBe('R')
    expect(store().stickers[4]).toBe('W')
  })

  it('clears painted stickers back to blank', () => {
    store().paint(0, 'R')
    store().clearStickers()
    expect(store().stickers).toEqual(emptyStickers())
  })

  it('steps through moves within bounds and records timing', () => {
    store().startSolve(['R', 'U', "F'"], 1000)
    expect(store()).toMatchObject({ step: 0, startedAt: 1000, finishedAt: null })
    store().back()
    expect(store().step).toBe(0)
    store().next()
    store().next()
    store().next()
    expect(store().step).toBe(2)
    store().finish(6000)
    expect(store().finishedAt).toBe(6000)
  })

  it('clearSolve drops the moves but keeps the stickers', () => {
    store().paint(0, 'R')
    store().startSolve(['R'], 0)
    store().clearSolve()
    expect(store().moves).toEqual([])
    expect(store().stickers[0]).toBe('R')
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/store/solve-store.test.ts`
Expected: FAIL, cannot resolve `./solve-store`.

- [ ] **Step 3: Create `src/store/solve-store.ts`**

```ts
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyStickers, isCenter } from '../cube/state'
import type { Color, Sticker } from '../cube/types'

type SolveData = {
  stickers: Sticker[]
  /** The solution, in cubing notation. */
  moves: string[]
  /** Index of the move currently being shown. */
  step: number
  startedAt: number | null
  finishedAt: number | null
}

type SolveActions = {
  paint: (index: number, color: Color) => void
  loadStickers: (stickers: Sticker[]) => void
  clearStickers: () => void
  startSolve: (moves: string[], now?: number) => void
  next: () => void
  back: () => void
  finish: (now?: number) => void
  clearSolve: () => void
  reset: () => void
}

const noSolve = { moves: [], step: 0, startedAt: null, finishedAt: null }

export const useSolveStore = create<SolveData & SolveActions>()(
  persist(
    (set) => ({
      stickers: emptyStickers(),
      ...noSolve,
      paint: (index, color) =>
        set((s) => {
          if (isCenter(index)) return s
          const stickers = [...s.stickers]
          stickers[index] = color
          return { stickers }
        }),
      loadStickers: (stickers) => set({ stickers: [...stickers], ...noSolve }),
      clearStickers: () => set({ stickers: emptyStickers() }),
      startSolve: (moves, now = Date.now()) => set({ moves, step: 0, startedAt: now, finishedAt: null }),
      next: () => set((s) => ({ step: Math.min(s.step + 1, Math.max(s.moves.length - 1, 0)) })),
      back: () => set((s) => ({ step: Math.max(s.step - 1, 0) })),
      finish: (now = Date.now()) => set({ finishedAt: now }),
      clearSolve: () => set(noSolve),
      reset: () => set({ stickers: emptyStickers(), ...noSolve }),
    }),
    {
      name: 'qc-solve',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ stickers, moves, step, startedAt, finishedAt }) => ({ stickers, moves, step, startedAt, finishedAt }),
    },
  ),
)
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run src/store`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store/solve-store.ts src/store/solve-store.test.ts
git commit -m "feat: add solve store for stickers, moves and timing"
```

---

### Task 12: Enter colors screen

**Files:**
- Create: `src/screens/enter/errors.ts`, `src/screens/enter/StickerCell.tsx`, `src/screens/enter/FaceEditor.tsx`, `src/screens/enter/FaceTabs.tsx`, `src/screens/enter/ColorPalette.tsx`, `src/screens/enter/CubeNet.tsx`, `src/screens/EnterColors.tsx`
- Modify: `src/App.tsx`
- Test: `src/screens/EnterColors.test.tsx`

Layout: the user edits one face at a time on a big 3×3 grid (each sticker ≥64px, easy to tap on a phone), picks faces from tabs, and sees the whole cube in a small read-only net. Centers are fixed.

- [ ] **Step 1: Write the failing test `src/screens/EnterColors.test.tsx`**

```tsx
import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import { solve } from '../solver/client'
import { EnterColors } from './EnterColors'

vi.mock('../solver/client', () => ({
  solve: vi.fn(async () => ['R', "U'"]),
  warmUpSolver: vi.fn(),
}))

const SCRAMBLED = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'
const TWISTED = 'WWWWWWWWGWRRRRRRRRGGRGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'
const SOLVED = 'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'

const routes = (
  <>
    <Route path="/enter" element={<EnterColors />} />
    <Route path="/solve" element={<p>solve page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('EnterColors', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    vi.mocked(solve).mockClear()
  })

  it('starts blank, with Solve disabled and a helpful message', () => {
    renderAt('/enter', routes)
    expect(screen.getByText('48 stickers are still blank. Pick a color, then tap the blank stickers.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
  })

  it('paints a sticker with the chosen color; centers are fixed', async () => {
    const { user } = renderAt('/enter', routes)
    await user.click(screen.getByRole('button', { name: 'red' }))
    const front = screen.getByRole('group', { name: 'Front face' })
    await user.click(within(front).getByRole('button', { name: 'Row 1, column 1: blank' }))
    expect(within(front).getByRole('button', { name: 'Row 1, column 1: red' })).toBeInTheDocument()
    expect(within(front).getByRole('button', { name: 'Center, always green' })).toBeDisabled()
  })

  it('switches faces with the tabs', async () => {
    const { user } = renderAt('/enter', routes)
    await user.click(screen.getByRole('button', { name: /^Top/ }))
    expect(screen.getByRole('group', { name: 'Top face' })).toBeInTheDocument()
  })

  it('explains an impossible cube and keeps Solve disabled', () => {
    renderAt(`/enter?state=${TWISTED}`, routes)
    expect(screen.getByText(/One corner looks twisted/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solve it' })).toBeDisabled()
  })

  it('solves a valid cube and goes to the guided solve', async () => {
    const { user } = renderAt(`/enter?state=${SCRAMBLED}`, routes)
    expect(screen.getByText('Looks like a real cube. Ready to solve!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText('solve page')).toBeInTheDocument()
    expect(solve).toHaveBeenCalledWith('UUUUUUURRBBBDRRDRRRDDRFFRFFDLLDDBDDBFFFLLFLLFLLLUBBUBB')
    expect(useSolveStore.getState().moves).toEqual(['R', "U'"])
  })

  it('says so when the cube is already solved', async () => {
    vi.mocked(solve).mockResolvedValueOnce([])
    const { user } = renderAt(`/enter?state=${SOLVED}`, routes)
    await user.click(screen.getByRole('button', { name: 'Solve it' }))
    expect(await screen.findByText(/already solved/)).toBeInTheDocument()
  })

  it('asks before clearing all colors', async () => {
    const { user } = renderAt(`/enter?state=${SCRAMBLED}`, routes)
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Clear all colors?' })
    await user.click(within(dialog).getByRole('button', { name: 'Clear all' }))
    expect(screen.getByText(/48 stickers are still blank/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run src/screens/EnterColors.test.tsx`
Expected: FAIL, cannot resolve `./EnterColors`.

- [ ] **Step 3: Create `src/screens/enter/errors.ts`**

```ts
import type { TFunction } from 'i18next'
import type { ValidationError } from '../../cube/validate'

export function errorMessage(t: TFunction, error: ValidationError): string {
  switch (error.kind) {
    case 'empty':
      return t('errors.empty', { n: error.n })
    case 'count':
      return t('errors.count', { n: error.n, color: t(`colors.${error.color}`) })
    default:
      return t(`errors.${error.kind}`)
  }
}

export function highlightedStickers(errors: readonly ValidationError[]): Set<number> {
  const set = new Set<number>()
  for (const e of errors) if ('stickers' in e) for (const i of e.stickers) set.add(i)
  return set
}
```

- [ ] **Step 4: Create `src/screens/enter/StickerCell.tsx`**

```tsx
import { TriangleAlert } from 'lucide-react'
import { STICKER_HEX, STICKER_TEXT_HEX } from '../../cube/colors'
import type { Sticker } from '../../cube/types'

type StickerCellProps = {
  color: Sticker
  label: string
  disabled: boolean
  flagged: boolean
  onClick: () => void
}

export function StickerCell({ color, label, disabled, flagged, onClick }: StickerCellProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-invalid={flagged || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex aspect-square min-h-16 items-center justify-center rounded-[10px] font-mono text-xl font-bold disabled:cursor-default ${
        color ? '' : 'border-2 border-dashed border-ink-muted bg-surface text-ink-muted'
      } ${flagged ? 'outline-[3px] outline-offset-2 outline-dashed outline-danger' : ''}`}
      style={color ? { backgroundColor: STICKER_HEX[color], color: STICKER_TEXT_HEX[color] } : undefined}
    >
      <span aria-hidden="true">{color ?? '?'}</span>
      {flagged && (
        <TriangleAlert
          aria-hidden="true"
          size={20}
          className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-surface p-0.5 text-danger"
        />
      )}
    </button>
  )
}
```

- [ ] **Step 5: Create `src/screens/enter/FaceEditor.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { FACE_BASE, type Face, type Sticker } from '../../cube/types'
import { StickerCell } from './StickerCell'

type FaceEditorProps = {
  face: Face
  stickers: readonly Sticker[]
  highlighted: ReadonlySet<number>
  onPaint: (index: number) => void
}

export function FaceEditor({ face, stickers, highlighted, onPaint }: FaceEditorProps) {
  const { t } = useTranslation()
  const base = FACE_BASE[face]
  return (
    <div
      role="group"
      aria-label={t('enter.faceGrid', { face: t(`faces.${face}`) })}
      className="grid w-full max-w-[18rem] grid-cols-3 gap-2 rounded-card border-[2.5px] border-ink bg-cube-body p-2"
    >
      {Array.from({ length: 9 }, (_, k) => {
        const index = base + k
        const color = stickers[index]
        const colorName = color ? t(`colors.${color}`) : t('colors.empty')
        const isCenter = k === 4
        const label = isCenter
          ? t('enter.centerLabel', { color: colorName })
          : t('enter.stickerLabel', { row: Math.floor(k / 3) + 1, col: (k % 3) + 1, color: colorName })
        return (
          <StickerCell
            key={index}
            color={color}
            label={label}
            disabled={isCenter}
            flagged={highlighted.has(index)}
            onClick={() => onPaint(index)}
          />
        )
      })}
    </div>
  )
}
```

- [ ] **Step 6: Create `src/screens/enter/FaceTabs.tsx`**

```tsx
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { countFilled } from '../../cube/state'
import { CENTER_INDEX, type Color, type Face, type Sticker } from '../../cube/types'

/** Order that matches the hold-and-turn hints. */
export const ENTRY_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D']

type FaceTabsProps = {
  selected: Face
  stickers: readonly Sticker[]
  onSelect: (face: Face) => void
}

export function FaceTabs({ selected, stickers, onSelect }: FaceTabsProps) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('enter.faceTabs')} className="flex flex-wrap justify-center gap-2">
      {ENTRY_ORDER.map((face) => {
        const filled = countFilled(stickers, face)
        return (
          <button
            key={face}
            type="button"
            aria-pressed={selected === face}
            onClick={() => onSelect(face)}
            className="flex min-h-11 items-center gap-2 rounded-button border-[2.5px] border-ink bg-surface px-3 font-bold aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-sm border-2 border-ink"
              style={{ backgroundColor: STICKER_HEX[stickers[CENTER_INDEX[face]] as Color] }}
            />
            {t(`faces.${face}`)}
            <span className="font-mono text-sm">{filled}/9</span>
            {filled === 9 && <Check aria-hidden="true" size={16} strokeWidth={3} />}
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 7: Create `src/screens/enter/ColorPalette.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { STICKER_HEX } from '../../cube/colors'
import { COLORS, type Color } from '../../cube/types'

export function ColorPalette({ value, onChange }: { value: Color; onChange: (color: Color) => void }) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('enter.palette')} className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-3">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className="flex min-h-12 items-center gap-2 rounded-button border-[2.5px] border-ink bg-surface px-3 font-bold aria-pressed:bg-accent-soft aria-pressed:ring-[3px] aria-pressed:ring-ink"
        >
          <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-md border-2 border-ink" style={{ backgroundColor: STICKER_HEX[c] }} />
          <span className="inline-block first-letter:uppercase">{t(`colors.${c}`)}</span>
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Step 8: Create `src/screens/enter/CubeNet.tsx`** (read-only overview)

```tsx
import { STICKER_HEX } from '../../cube/colors'
import { FACE_BASE, FACES, type Face, type Sticker } from '../../cube/types'

/** Where each face sits on the unfolded net, in face-sized units (column, row). */
const NET_POSITION: Record<Face, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }

export function CubeNet({ stickers, highlighted }: { stickers: readonly Sticker[]; highlighted: ReadonlySet<number> }) {
  return (
    <div aria-hidden="true" className="grid w-full max-w-[16rem] grid-cols-12 gap-[2px]">
      {FACES.flatMap((face) =>
        Array.from({ length: 9 }, (_, k) => {
          const [col, row] = NET_POSITION[face]
          const index = FACE_BASE[face] + k
          const color = stickers[index]
          return (
            <span
              key={index}
              className={`aspect-square rounded-[3px] ${color ? '' : 'border border-dashed border-ink-muted'} ${
                highlighted.has(index) ? 'outline-2 outline-offset-1 outline-danger' : ''
              }`}
              style={{
                gridColumn: col * 3 + (k % 3) + 1,
                gridRow: row * 3 + Math.floor(k / 3) + 1,
                backgroundColor: color ? STICKER_HEX[color] : undefined,
              }}
            />
          )
        }),
      )}
    </div>
  )
}
```

- [ ] **Step 9: Create `src/screens/EnterColors.tsx`**

```tsx
import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { isCenter, parseStickerParam } from '../cube/state'
import type { Color, Face } from '../cube/types'
import { validateStickers } from '../cube/validate'
import { solve, warmUpSolver } from '../solver/client'
import { useSolveStore } from '../store/solve-store'
import { ColorPalette } from './enter/ColorPalette'
import { CubeNet } from './enter/CubeNet'
import { errorMessage, highlightedStickers } from './enter/errors'
import { FaceEditor } from './enter/FaceEditor'
import { FaceTabs } from './enter/FaceTabs'

type Status = 'idle' | 'solving' | 'alreadySolved' | 'failed'

export function EnterColors() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const stickers = useSolveStore((s) => s.stickers)
  const paint = useSolveStore((s) => s.paint)
  const loadStickers = useSolveStore((s) => s.loadStickers)
  const clearStickers = useSolveStore((s) => s.clearStickers)
  const startSolve = useSolveStore((s) => s.startSolve)

  const [brush, setBrush] = useState<Color>('W')
  const [face, setFace] = useState<Face>('F')
  const [status, setStatus] = useState<Status>('idle')
  const [confirmClear, setConfirmClear] = useState(false)

  const stateParam = params.get('state')
  useEffect(() => {
    if (!stateParam) return
    const parsed = parseStickerParam(stateParam)
    if (parsed) loadStickers(parsed)
  }, [stateParam, loadStickers])

  useEffect(() => warmUpSolver(), [])

  const result = useMemo(() => validateStickers(stickers), [stickers])
  const errors = useMemo(() => (result.ok ? [] : result.errors), [result])
  const highlighted = useMemo(() => highlightedStickers(errors), [errors])
  const anyPainted = stickers.some((s, i) => s !== null && !isCenter(i))

  async function handleSolve() {
    if (!result.ok) return
    setStatus('solving')
    try {
      const moves = await solve(result.facelets)
      if (moves.length === 0) {
        setStatus('alreadySolved')
        return
      }
      startSolve(moves)
      navigate('/solve')
    } catch {
      setStatus('failed')
    }
  }

  function handlePaint(index: number) {
    setStatus('idle')
    paint(index, brush)
  }

  return (
    <div>
      <ButtonLink to="/" variant="ghost" className="-ml-3">
        <X aria-hidden="true" size={22} />
        {t('enter.exit')}
      </ButtonLink>
      <h1 className="mt-2 text-3xl sm:text-4xl">{t('enter.title')}</h1>
      <p className="mt-2 max-w-prose text-ink-muted">{t('enter.lead')}</p>

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-4">
          <FaceTabs selected={face} stickers={stickers} onSelect={setFace} />
          <p className="max-w-sm text-center">{t(`enter.hint.${face}`)}</p>
          <FaceEditor face={face} stickers={stickers} highlighted={highlighted} onPaint={handlePaint} />
          <div className="w-full max-w-md">
            <ColorPalette value={brush} onChange={setBrush} />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl">{t('enter.overview')}</h2>
            <div className="mt-3">
              <CubeNet stickers={stickers} highlighted={highlighted} />
            </div>
          </div>

          <div aria-live="polite" className="flex flex-col gap-2">
            {result.ok && status === 'idle' && (
              <p className="flex items-start gap-2 font-bold text-success">
                <CircleCheck aria-hidden="true" size={22} className="mt-0.5 shrink-0" />
                {t('enter.ready')}
              </p>
            )}
            {errors.map((e) => (
              <p key={e.kind + ('color' in e ? e.color : '')} className={`flex items-start gap-2 ${e.kind === 'empty' ? 'text-ink-muted' : 'font-bold text-danger'}`}>
                {e.kind !== 'empty' && <TriangleAlert aria-hidden="true" size={22} className="mt-0.5 shrink-0" />}
                {errorMessage(t, e)}
              </p>
            ))}
            {status === 'alreadySolved' && <p className="font-bold">{t('enter.alreadySolved')}</p>}
            {status === 'failed' && <p className="font-bold text-danger">{t('enter.solverFailed')}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSolve} disabled={!result.ok || status === 'solving'} className="w-full sm:w-auto">
              {status === 'solving' ? t('enter.solving') : t('enter.solve')}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmClear(true)} disabled={!anyPainted}>
              {t('enter.clear')}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t('enter.clearConfirmTitle')}
        body={t('enter.clearConfirmBody')}
        confirmLabel={t('enter.clearConfirmYes')}
        cancelLabel={t('enter.clearConfirmNo')}
        onConfirm={() => {
          clearStickers()
          setStatus('idle')
          setConfirmClear(false)
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )
}
```

- [ ] **Step 10: Add the route in `src/App.tsx`.** Full file:

```tsx
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { FocusLayout } from './components/FocusLayout'
import { ComingSoon } from './screens/ComingSoon'
import { EnterColors } from './screens/EnterColors'
import { Home } from './screens/Home'
import { SettingsScreen } from './screens/SettingsScreen'
import { useThemeSync } from './theme/useThemeSync'

export const appRoutes = (
  <>
    <Route element={<AppShell />}>
      <Route index element={<Home />} />
      <Route path="timer" element={<ComingSoon kind="timer" />} />
      <Route path="history" element={<ComingSoon kind="history" />} />
      <Route path="settings" element={<SettingsScreen />} />
    </Route>
    <Route element={<FocusLayout />}>
      <Route path="enter" element={<EnterColors />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export default function App() {
  useThemeSync()
  return (
    <BrowserRouter>
      <Routes>{appRoutes}</Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 11: Run tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: all PASS; typecheck clean.

- [ ] **Step 12: Try it**

Run: `npm run dev`, open `http://localhost:5173/enter?state=WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB`.
Check: green "Ready to solve!" message; every tab shows 9/9; the net matches the face grids. Paint one red sticker orange: two count errors appear and Solve disables. At 375px the face grid stickers are at least 64px and the palette sits under the grid. Stop the server.

- [ ] **Step 13: Commit**

```bash
git add src
git commit -m "feat: add hand-entry color screen with live validation"
```

---

### Task 13: 3D cube player wrapper

**Files:**
- Create: `src/player/CubePlayer.tsx`

TwistyPlayer needs WebGL, which jsdom lacks, so this component is checked in the browser (Step 2) and by the end-to-end test, and mocked in screen tests.

How it steps: for move index `step`, the player's setup is "the scramble, then every move before `step`", its alg is the single current move, and it plays from the start. `setupAlg` is the inverse of the whole solution, which turns a solved cube into the user's scramble.

- [ ] **Step 1: Create `src/player/CubePlayer.tsx`**

```tsx
import { TwistyPlayer } from 'cubing/twisty'
import { useEffect, useRef } from 'react'
import { joinMoves } from '../moves'

type CubePlayerProps = {
  /** Moves that turn a solved cube into the user's scramble. */
  setupAlg: string
  moves: readonly string[]
  /** Index of the move to animate. */
  step: number
  /** Change this number to replay the current move. */
  replayToken: number
  tempo: number
  label: string
}

export function CubePlayer({ setupAlg, moves, step, replayToken, tempo, label }: CubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<TwistyPlayer | null>(null)

  useEffect(() => {
    const player = new TwistyPlayer({
      puzzle: '3x3x3',
      visualization: '3D',
      controlPanel: 'none',
      background: 'none',
      hintFacelets: 'floating',
      experimentalDragInput: 'auto',
      experimentalSetupAnchor: 'start',
    })
    player.style.width = '100%'
    player.style.height = '100%'
    hostRef.current?.appendChild(player)
    playerRef.current = player
    return () => {
      player.remove()
      playerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (playerRef.current) playerRef.current.tempoScale = tempo
  }, [tempo])

  useEffect(() => {
    const player = playerRef.current
    if (!player) return
    const current = moves[step] ?? ''
    player.experimentalSetupAlg = joinMoves(setupAlg, ...moves.slice(0, step))
    player.alg = current
    player.jumpToStart()
    if (!current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) player.jumpToEnd()
    else player.play()
  }, [setupAlg, moves, step, replayToken])

  return <div ref={hostRef} role="img" aria-label={label} className="aspect-square w-full" />
}
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: clean. If TypeScript rejects one of the constructor options, open `node_modules/cubing/dist/lib/cubing/twisty/index.d.ts`, search for `TwistyPlayerConfig`, and use the option's exact name. Don't remove the option.

- [ ] **Step 3: Commit**

```bash
git add src/player
git commit -m "feat: add TwistyPlayer wrapper that animates one move at a time"
```

---

### Task 14: Guided solve and Solved screens

**Files:**
- Create: `src/screens/GuidedSolve.tsx`, `src/screens/Solved.tsx`
- Modify: `src/App.tsx`
- Test: `src/screens/GuidedSolve.test.tsx`, `src/screens/Solved.test.tsx`

- [ ] **Step 1: Write the failing test `src/screens/GuidedSolve.test.tsx`**

```tsx
import { screen, within } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import GuidedSolve from './GuidedSolve'

vi.mock('../player/CubePlayer', () => ({
  CubePlayer: ({ label, step }: { label: string; step: number }) => <div role="img" aria-label={label} data-step={step} />,
}))

const routes = (
  <>
    <Route path="/solve" element={<GuidedSolve />} />
    <Route path="/solved" element={<p>solved page</p>} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('GuidedSolve', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    useSolveStore.getState().startSolve(['R', "U'"], 0)
  })

  it('shows the current move with notation and a plain-language caption', () => {
    renderAt('/solve', routes)
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('R')).toBeInTheDocument()
    expect(screen.getByText('Turn the right side up, away from you')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
  })

  it('steps forward and back with the buttons, then finishes', async () => {
    const { user } = renderAt('/solve', routes)
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Move 2 of 2')).toBeInTheDocument()
    expect(screen.getByText('U\u2032')).toBeInTheDocument()
    expect(screen.getByText('Turn the top layer to the right')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('solved page')).toBeInTheDocument()
    expect(useSolveStore.getState().finishedAt).not.toBeNull()
  })

  it('supports the keyboard', async () => {
    const { user } = renderAt('/solve', routes)
    await user.keyboard('{ArrowRight}')
    expect(screen.getByText('Move 2 of 2')).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByText('Move 1 of 2')).toBeInTheDocument()
  })

  it('announces each move to screen readers', async () => {
    const { user } = renderAt('/solve', routes)
    const live = screen.getByTestId('move-announcer')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveTextContent('Move 1 of 2. Turn the right side up, away from you')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(live).toHaveTextContent('Move 2 of 2. Turn the top layer to the right')
  })

  it('asks before leaving, and clears the solve when you leave', async () => {
    const { user } = renderAt('/solve', routes)
    await user.click(screen.getByRole('button', { name: 'Exit' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Leave this solve?' })
    await user.click(within(dialog).getByRole('button', { name: 'Leave' }))
    expect(await screen.findByText('home page')).toBeInTheDocument()
    expect(useSolveStore.getState().moves).toEqual([])
  })

  it('sends you to color entry when there is nothing to solve', () => {
    useSolveStore.getState().reset()
    renderAt('/solve', routes)
    expect(screen.getByText('enter page')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Write the failing test `src/screens/Solved.test.tsx`**

```tsx
import { screen } from '@testing-library/react'
import { Route } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderAt } from '../test/render'
import { useSolveStore } from '../store/solve-store'
import { Solved } from './Solved'

const routes = (
  <>
    <Route path="/solved" element={<Solved />} />
    <Route path="/enter" element={<p>enter page</p>} />
    <Route path="/" element={<p>home page</p>} />
  </>
)

describe('Solved', () => {
  beforeEach(() => {
    useSolveStore.getState().reset()
    useSolveStore.getState().paint(0, 'R')
    useSolveStore.getState().startSolve(['R', "U'"], 0)
    useSolveStore.getState().finish(65_000)
  })

  it('shows move count and time', () => {
    renderAt('/solved', routes)
    expect(screen.getByRole('heading', { level: 1, name: 'Solved!' })).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('1:05')).toBeInTheDocument()
  })

  it('"Solve another" clears everything and opens color entry', async () => {
    const { user } = renderAt('/solved', routes)
    await user.click(screen.getByRole('button', { name: 'Solve another' }))
    expect(await screen.findByText('enter page')).toBeInTheDocument()
    expect(useSolveStore.getState().moves).toEqual([])
    expect(useSolveStore.getState().stickers[0]).toBeNull()
  })
})
```

- [ ] **Step 3: Run them to make sure they fail**

Run: `npx vitest run src/screens/GuidedSolve.test.tsx src/screens/Solved.test.tsx`
Expected: FAIL, cannot resolve `./GuidedSolve` and `./Solved`.

- [ ] **Step 4: Create `src/screens/GuidedSolve.tsx`** (default export, so the route can lazy-load it and keep cubing.js out of the first page load)

```tsx
import { ArrowLeft, ArrowRight, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { formatMove, invertMoves, moveCaptionKey } from '../moves'
import { CubePlayer } from '../player/CubePlayer'
import { SPEED_TEMPO, useSettings } from '../store/settings-store'
import { useSolveStore } from '../store/solve-store'

const AUTOPLAY_BASE_MS = 1600

export default function GuidedSolve() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const moves = useSolveStore((s) => s.moves)
  const step = useSolveStore((s) => s.step)
  const next = useSolveStore((s) => s.next)
  const back = useSolveStore((s) => s.back)
  const finish = useSolveStore((s) => s.finish)
  const clearSolve = useSolveStore((s) => s.clearSolve)
  const tempo = SPEED_TEMPO[useSettings((s) => s.speed)]

  const [replayToken, setReplayToken] = useState(0)
  const [autoplay, setAutoplay] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)

  const setupAlg = useMemo(() => invertMoves(moves).join(' '), [moves])
  const total = moves.length
  const isLast = step >= total - 1
  const move = moves[step]

  const goNext = useCallback(() => {
    if (isLast) {
      finish()
      navigate('/solved')
    } else {
      next()
    }
  }, [isLast, finish, navigate, next])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (exitOpen || e.altKey || e.ctrlKey || e.metaKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'ArrowRight' || (e.key === ' ' && !target?.closest('button, a'))) {
        e.preventDefault()
        goNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        back()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext, back, exitOpen])

  useEffect(() => {
    if (!autoplay || isLast) return
    const id = window.setTimeout(next, AUTOPLAY_BASE_MS / tempo)
    return () => window.clearTimeout(id)
  }, [autoplay, step, isLast, tempo, next])

  if (total === 0 || !move) return <Navigate to="/enter" replace />

  const progress = t('solve.progress', { current: step + 1, total })
  const caption = t(moveCaptionKey(move))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" className="-ml-3" onClick={() => setExitOpen(true)}>
          <X aria-hidden="true" size={22} />
          {t('solve.exit')}
        </Button>
        <p className="font-mono font-bold">{progress}</p>
      </div>

      <div
        role="progressbar"
        aria-label={t('solve.progressLabel')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={step}
        className="h-3 w-full overflow-hidden rounded-full border-2 border-ink bg-surface"
      >
        <div
          className="h-full origin-left bg-accent transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${step / total})` }}
        />
      </div>

      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="mx-auto w-full max-w-[22rem]">
          <CubePlayer
            setupAlg={setupAlg}
            moves={moves}
            step={step}
            replayToken={replayToken}
            tempo={tempo}
            label={t('solve.cubeLabel')}
          />
        </div>

        <div>
          <p aria-hidden="true" className="font-mono text-7xl font-bold leading-none">
            {formatMove(move)}
          </p>
          <p aria-hidden="true" className="mt-3 font-heading text-2xl font-bold">
            {caption}
          </p>
          <p data-testid="move-announcer" aria-live="polite" aria-atomic="true" className="sr-only">
            {`${progress}. ${caption}`}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <Button variant="secondary" onClick={back} disabled={step === 0} className="px-2">
              <ArrowLeft aria-hidden="true" size={20} />
              {t('solve.back')}
            </Button>
            <Button variant="secondary" onClick={() => setReplayToken((n) => n + 1)} className="px-2">
              <RotateCcw aria-hidden="true" size={20} />
              {t('solve.replay')}
            </Button>
            <Button onClick={goNext} className="px-2">
              {isLast ? t('solve.done') : t('solve.next')}
              <ArrowRight aria-hidden="true" size={20} />
            </Button>
          </div>

          <label className="mt-5 inline-flex min-h-11 items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={autoplay}
              onChange={(e) => setAutoplay(e.target.checked)}
              className="h-5 w-5 accent-[var(--qc-accent)]"
            />
            {t('solve.autoplay')}
          </label>
          <p className="mt-2 hidden text-ink-muted lg:block">{t('solve.keyboardHint')}</p>
        </div>
      </div>

      <ConfirmDialog
        open={exitOpen}
        title={t('solve.exitConfirmTitle')}
        body={t('solve.exitConfirmBody')}
        confirmLabel={t('solve.exitConfirmYes')}
        cancelLabel={t('solve.exitConfirmNo')}
        onConfirm={() => {
          navigate('/')
          clearSolve()
        }}
        onCancel={() => setExitOpen(false)}
      />
    </div>
  )
}
```

The visible move letter and caption are `aria-hidden` because the live region already reads them; that way a screen reader hears each move once.

- [ ] **Step 5: Create `src/screens/Solved.tsx`**

```tsx
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { CubeBadge } from '../components/CubeBadge'
import { formatDuration } from '../lib/format'
import { useSolveStore } from '../store/solve-store'

export function Solved() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const moves = useSolveStore((s) => s.moves)
  const startedAt = useSolveStore((s) => s.startedAt)
  const finishedAt = useSolveStore((s) => s.finishedAt)
  const reset = useSolveStore((s) => s.reset)

  if (moves.length === 0 || startedAt === null) return <Navigate to="/" replace />
  const elapsed = (finishedAt ?? Date.now()) - startedAt

  return (
    <section className="flex flex-col items-center gap-6 py-10 text-center">
      <CubeBadge solved className="w-32 motion-safe:animate-pop" />
      <h1 className="text-5xl">{t('solved.title')}</h1>
      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-card border-[2.5px] border-ink bg-surface px-6 py-4">
          <dt className="text-ink-muted">{t('solved.moves')}</dt>
          <dd className="font-mono text-3xl font-bold">{moves.length}</dd>
        </div>
        <div className="rounded-card border-[2.5px] border-ink bg-surface px-6 py-4">
          <dt className="text-ink-muted">{t('solved.time')}</dt>
          <dd className="font-mono text-3xl font-bold">{formatDuration(elapsed)}</dd>
        </div>
      </dl>
      <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
        <Button
          className="w-full sm:w-auto"
          onClick={() => {
            navigate('/enter')
            reset()
          }}
        >
          {t('solved.again')}
        </Button>
        <ButtonLink to="/" variant="ghost" onClick={reset}>
          {t('solved.home')}
        </ButtonLink>
      </div>
    </section>
  )
}
```

- [ ] **Step 6: Add the routes in `src/App.tsx`.** Full file:

```tsx
import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { FocusLayout } from './components/FocusLayout'
import { ComingSoon } from './screens/ComingSoon'
import { EnterColors } from './screens/EnterColors'
import { Home } from './screens/Home'
import { SettingsScreen } from './screens/SettingsScreen'
import { Solved } from './screens/Solved'
import { useThemeSync } from './theme/useThemeSync'

const GuidedSolve = lazy(() => import('./screens/GuidedSolve'))

export const appRoutes = (
  <>
    <Route element={<AppShell />}>
      <Route index element={<Home />} />
      <Route path="timer" element={<ComingSoon kind="timer" />} />
      <Route path="history" element={<ComingSoon kind="history" />} />
      <Route path="settings" element={<SettingsScreen />} />
    </Route>
    <Route element={<FocusLayout />}>
      <Route path="enter" element={<EnterColors />} />
      <Route path="solve" element={<GuidedSolve />} />
      <Route path="solved" element={<Solved />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
)

export default function App() {
  useThemeSync()
  return (
    <BrowserRouter>
      <Routes>{appRoutes}</Routes>
    </BrowserRouter>
  )
}
```

- [ ] **Step 7: Run tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: all PASS; typecheck clean.

- [ ] **Step 8: Check the 3D cube by hand**

Run: `npm run dev`, open the scrambled `/enter?state=…` link from Task 12, press "Solve it".
Check:
1. The 3D cube shows the scrambled colors (compare with the net on the previous screen), then animates move 1.
2. Next animates the next move from where the last one ended; Back shows the previous move again; Replay repeats the current one.
3. Following the moves on a real cube (or watching the 3D one) ends with a solved cube on the last move, and Done opens the Solved screen with the move count and time.
4. Settings → speed Fast makes turns visibly quicker.
5. With reduced motion turned on (Windows: Settings → Accessibility → Visual effects → Animation effects off), moves snap instead of animating and the Solved badge doesn't bounce.
6. Dragging the 3D cube rotates the view.
If (1) or (2) is wrong, for example the cube animates the previous move or starts from the wrong state, the likely cause is the order of `alg` / `jumpToStart` / `play` in `CubePlayer`. Use superpowers:systematic-debugging before changing it.

- [ ] **Step 9: Commit**

```bash
git add src
git commit -m "feat: add guided solve with 3D moves, captions and solved screen"
```

---

### Task 15: End-to-end tests and full checks

**Files:**
- Create: `playwright.config.ts`, `e2e/solve.spec.ts`

- [ ] **Step 1: Install the Playwright browser**

Run: `npx playwright install chromium`
Expected: Chromium downloads (or reports it's already installed).

- [ ] **Step 2: Create `playwright.config.ts`**

```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'en-US',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
})
```

- [ ] **Step 3: Create `e2e/solve.spec.ts`**

```ts
import { expect, test } from '@playwright/test'

const SCRAMBLED = 'WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB'

test('hand-entered scramble is solved step by step', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/')
  await page.getByRole('link', { name: 'Solve my cube' }).click()
  await expect(page).toHaveURL(/\/enter$/)

  await page.goto(`/enter?state=${SCRAMBLED}`)
  await expect(page.getByText('Looks like a real cube. Ready to solve!')).toBeVisible()
  await page.getByRole('button', { name: 'Solve it' }).click()

  await expect(page).toHaveURL(/\/solve$/, { timeout: 20_000 })
  const progress = page.getByText(/^Move 1 of \d+$/)
  await expect(progress).toBeVisible()
  const total = Number((await progress.textContent())!.match(/of (\d+)/)![1])
  expect(total).toBeLessThanOrEqual(22)

  for (let i = 1; i < total; i++) {
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText(`Move ${i + 1} of ${total}`, { exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Done' }).click()

  await expect(page).toHaveURL(/\/solved$/)
  await expect(page.getByRole('heading', { name: 'Solved!' })).toBeVisible()
  await expect(page.getByText(String(total), { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('a sticker can be painted by hand', async ({ page }) => {
  await page.goto('/enter')
  await page.getByRole('button', { name: 'red' }).click()
  const front = page.getByRole('group', { name: 'Front face' })
  await front.getByRole('button', { name: 'Row 1, column 1: blank' }).click()
  await expect(front.getByRole('button', { name: 'Row 1, column 1: red' })).toBeVisible()
  await expect(page.getByText('47 stickers are still blank', { exact: false })).toBeVisible()
})

test('language and theme can be switched', async ({ page }) => {
  await page.goto('/settings')
  await page.getByText('Tiếng Việt', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await page.getByText('Tối', { exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible()
})
```

- [ ] **Step 4: Run the end-to-end tests**

Run: `npm run e2e`
Expected: 6 passed (3 tests × desktop and phone).

- [ ] **Step 5: Run the full solver property test**

Run: `npm run test:solver-full`
Expected: all unit tests PASS, including "solves 1000 random cubes in 22 moves or fewer" (about 1–2 minutes).

- [ ] **Step 6: Production build smoke test**

Run: `npm run build && npm run preview -- --port 4173`, open `http://localhost:4173/enter?state=WWWWWWWRRBBBYRRYRRRYYRGGRGGYOOYYBYYBGGGOOGOOGOOOWBBWBB`, press "Solve it".
Expected: the guided solve opens with an animated cube. This confirms the bundled worker and cubejs work outside the dev server. Stop the preview server.

- [ ] **Step 7: Phone check on the local network**

Run: `npm run dev -- --host`, open the printed `Network:` URL on a phone on the same Wi-Fi.
Check in portrait and landscape: bottom nav clears the home indicator; face grid stickers are easy to tap; the guided solve's Back / Replay / Next buttons fit on one row at 375px; the 3D cube can be dragged. Note any problem as a bug for this branch before finishing.

- [ ] **Step 8: Commit**

```bash
git add playwright.config.ts e2e
git commit -m "test: add end-to-end tests for hand entry, solving, language and theme"
```

- [ ] **Step 9: Push to GitHub**

```bash
git remote add origin https://github.com/Nguyen-Khoa21/QuikCube.git
git push -u origin main
```
Expected: `branch 'main' set up to track 'origin/main'`.

---

## Done when

- `npm test`, `npm run typecheck`, `npm run e2e` and `npm run test:solver-full` all pass.
- A user can open the site on a phone or laptop, enter a scrambled cube by hand, and follow it to solved on the 3D cube, in English or Vietnamese, in light or dark (spec phase 0 + 1 "done when").

## Later plans (not in this one)

- Phase 2: camera + vision + scan screen + Check colors from scan data.
- Phase 3: Teach me (LBL solver with stages), mode picker, history, Supabase accounts.
- Phase 4: timer spike, then the camera timer or tap timer, including the "show time / hide until finished" display option.
- Phase 5: PWA, offline, SEO, analytics, launch.
