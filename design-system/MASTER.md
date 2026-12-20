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
