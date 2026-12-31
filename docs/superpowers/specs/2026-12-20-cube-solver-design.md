# Cube solver website: design spec

Date: 2026-12-20
Status: draft, waiting for review

## 1. What we're building

A website that helps beginners solve a 3x3 Rubik's cube. The user shows each face of their cube to the camera, the site works out the cube's state, then walks them through the solution one move at a time with an animated 3D cube. A hands-free solve timer that stops on its own when the cube is solved is planned as a later phase, after a feasibility test.

### Goals

- A beginner who has never solved a cube can go from scrambled to solved using only the site.
- Scanning all six faces takes under a minute in normal indoor light, including any fixes.
- Two solve modes: **Fastest** (fewest moves) and **Teach me** (a learnable beginner method, stage by stage).
- Works on phones and laptops, in English and Vietnamese, in light and dark themes.
- Camera images never leave the user's device.

### Non-goals (for now)

- Cubes other than 3x3 (2x2, megaminx). 4x4 and 5x5 were added later: see the [big cubes design](2026-12-31-big-cubes-design.md).
- Public leaderboards (camera timing can't be made cheat-proof).
- A native mobile app. The site can be installed as a PWA instead.
- Arrows drawn over the live camera feed (augmented reality). It needs continuous cube tracking; revisit after the timer spike.

## 2. Decisions so far

| Topic | Decision |
|---|---|
| Main audience | Beginners |
| Solve style | Both: Fastest by default, Teach me as a toggle |
| Devices | Phone and laptop, responsive |
| Accounts | Optional. Everything works signed out; signing in syncs history |
| Visual style | A · Toy box (warm cream, chunky outlines, cube orange) |
| Themes | Light and dark, follows the device setting, manual toggle |
| Move display | Animated 3D cube the user can drag to rotate |
| Languages | English and Vietnamese, switchable |

## 3. User flow

```
Home ──► Scan (6 faces) ──► Check colors ──► Pick mode ──► Guided solve ──► Solved!
  │                              ▲                              │
  │                              └──── "Something's off" ◄──────┘
  ├──► Enter colors by hand (no camera fallback) ──► Check colors
  ├──► Timer (phase 4)
  └──► History / Account (optional sign-in)
```

### Screens

1. **Home.** One primary button, "Solve my cube". Secondary links: enter colors by hand, timer, history.
2. **Camera permission.** Explains why the camera is needed and that video stays on the device. If permission is refused, it offers the hand-entry fallback instead of a dead end.
3. **Scan.** Live camera with a 3x3 guide grid. A small 3D cube in the corner shows which face to show next and how to turn the cube to get there. A face is captured automatically once the grid has been steady and confident for about half a second; there's also a manual capture button. Progress shows six face chips that fill with the captured colors.
4. **Check colors.** A flat net of all 54 stickers. Stickers the classifier was unsure about are outlined. Tapping a sticker opens a six-color picker. Every sticker also shows its letter (W, Y, R, O, B, G) so color-blind users can check it. "Solve" is enabled only once the state is a valid cube; if not, the screen says what's wrong in plain words ("There are 10 red stickers and 8 orange. Check the highlighted ones.").
5. **Pick mode.** Two cards: Fastest (about 20 moves, "just follow along") and Teach me (about 100 moves in 7 named stages, "learn to solve it yourself"). The choice is remembered.
6. **Guided solve.** The 3D cube in the user's own colors, a large move letter (R′), a plain-language caption ("Turn the right side toward you"), and Back / Replay / Next buttons. Keyboard: Space or → for next, ← for back. Optional auto-play with a speed control. In Teach me, a stage bar on top ("Stage 2 of 7: white corners") with a one-paragraph explanation the first time each stage starts.
7. **Solved.** A celebration (one short animation, skipped under reduced motion), move count, time taken, and "Solve another".
8. **History** (signed in or on-device). A list of past solves and timer results.
9. **Settings.** Language, theme, sticker color scheme, animation speed, camera choice (front/back), timer display (show the time while solving, or hide it until finished).

### Navigation

- Phone: bottom bar with four items: Solve, Timer, History, Settings. Each has an icon and a label.
- Laptop (≥1024px): the same four items in a top bar.
- The scan and guided-solve flow hides the nav to keep focus, but always shows a visible "Exit" with a confirmation if progress would be lost.
- Every top-level screen has its own URL so back/forward and sharing work.

## 4. Architecture

Everything that matters runs in the browser. The only server is Supabase, for optional accounts.

```
┌────────────────────────── Browser ──────────────────────────┐
│ UI (React)                                                   │
│   screens ─ components ─ theme tokens ─ i18n                 │
│                                                              │
│ camera/   getUserMedia, device pick, mirroring               │
│ vision/   frame → 9 sticker colors per face (pure functions) │
│ cube/     54-sticker state, validation, move application     │
│ solver/   Web Worker: fastest (Kociemba) + beginner (LBL)    │
│ player/   3D cube wrapper (cubing.js TwistyPlayer)           │
│ timer/    phase 4: hand + solved-face detection              │
│ store/    app state (Zustand) + on-device history (IndexedDB)│
└──────────────────────────────┬───────────────────────────────┘
                               │ only solve results, never video
                        Supabase (auth + Postgres)
```

### Modules and their boundaries

Each module has one job and a small interface, so it can be tested on its own.

| Module | Input → output | Depends on |
|---|---|---|
| `camera` | device choice → `MediaStream`, frame grabs | browser APIs |
| `vision` | image frame + grid position → 9 `{color, confidence}` | nothing (pure) |
| `cube` | 54 sticker colors → `CubeState` or a list of validation errors | nothing (pure) |
| `solver` | `CubeState` + mode → `Solution` (moves, grouped into stages) | `cube`, solver libs |
| `player` | `CubeState` + moves + current index → rendered 3D cube | cubing.js |
| `timer` | camera frames → `start` / `stop` events | `vision`, MediaPipe |
| `store` | app events → persisted state | Zustand, IndexedDB, Supabase |

### Data flow for one solve

1. `camera` gives frames; the scan screen passes the guide-grid area of each frame to `vision`.
2. `vision` returns 9 colors with confidences per face; the screen keeps the 6 faces.
3. `cube` turns 54 colors into a `CubeState`, or explains why it can't.
4. The user fixes stickers if needed; `cube` re-validates on every change.
5. `solver` runs in a Web Worker, so the page never freezes, and returns a `Solution`.
6. `player` shows the cube in the scanned state and animates each move as the user steps.
7. When finished, `store` saves the result on the device, and to Supabase if signed in.

## 5. Computer vision

### Scanning approach: guide grid + color math, not a trained model

For scanning, a trained detector isn't the most reliable option. The user is already holding the cube up to the camera, so a guide grid tells us where the stickers are. The hard part is telling colors apart, especially red vs orange and white vs yellow under warm light. Classic color math handles that better than a small model does:

1. **Sample.** For each of the 9 grid cells, take the median color of the inner ~50% of the cell to skip edges, glare and the black plastic.
2. **Convert** to CIELAB, a color space where distances match human perception.
3. **Anchor on centers.** The 6 center stickers never move and are all different colors, so they set the reference color for each of the six colors *under this user's lighting*.
4. **Balanced assignment.** Each color must appear exactly 9 times. Assign all 54 stickers to colors so each color gets 9 and the total color distance is as small as possible. This fixes most red/orange mix-ups on its own.
5. **Confidence.** If a sticker is almost as close to its second-best color as to its best, mark it unsure so the Check colors screen outlines it.
6. **Glare check.** If a cell is mostly blown-out white, ask the user to tilt the cube slightly rather than guessing.

**Front-camera mirroring.** The preview is mirrored so it feels like a mirror, but sampling uses the un-mirrored frame, and the face's column order is flipped accordingly. Tests cover both cameras.

**Scan order.** Hold the cube with white facing the camera and green on top. Then: front → turn the cube left 3 times for the right, back, and left faces → turn left once more to get back to the front → tip it toward you to show the top → tip it back the other way, past the front, to show the bottom. The corner 3D cube animates each turn. Orientation is checked from the centers, so a face shown sideways is caught.

**Color scheme.** The default is the standard scheme (white opposite yellow, green opposite blue, red opposite orange). Because the centers are scanned, the site can detect other schemes and adapt.

### Where trained models are used

- **Timer (phase 4).** The cube moves freely in the user's hands, so we need to find it anywhere in the frame:
  - **MediaPipe Hand Landmarker** (Apache 2.0, runs in the browser) for "hands on / off the cube".
  - A **cube / sticker detector** to find visible faces, then the same color math to check whether each face is a single color.
- **Optional scan upgrade.** Auto-find the cube without the guide grid, using the same detector.

### Model licensing

Ultralytics YOLO (v8, 11 and later) code *and the models trained with it* are AGPL-3.0, which covers websites that use them over a network. That would force the whole site to be open-source under AGPL, or need a paid licence. So:

- Use Apache-2.0 detectors: **RF-DETR** (check which weights are Apache), **D-FINE**, **RT-DETR from Baidu's original repo** (not through Ultralytics), or **MediaPipe Model Maker**.
- Existing Roboflow Universe datasets (for example "Rubiks cube detector", CC BY 4.0, 559 images) can be used to train or fine-tune, with credit given.
- Run models in the browser with ONNX Runtime Web (WebGPU, falling back to WASM) or MediaPipe Tasks. No frames are sent to a server, and nothing like Roboflow's hosted API is used.

## 6. Solvers

### Fastest mode: Kociemba two-phase

- Finds a solution of about 20 moves (rarely more than 22) in well under a second. A truly optimal solver needs gigabytes of tables and is impractical in a browser; two-phase is the standard choice.
- Library: **`cubejs`** (MIT, Kociemba), run in our own Web Worker. It takes the 54-sticker string directly, which matches our `cube` module. Tested: table setup ~1.5 s once per visit, then ~90 ms per solve, 22 moves or fewer.
- Alternative behind the same `solver` wrapper: cubing.js `cubing/search` (MPL-2.0 / GPL-3.0; fine unmodified under MPL-2.0). It would need a sticker-to-pattern conversion, so it's not the first choice.

### Teach me mode: beginner layer-by-layer

The standard 7-stage beginner method, each with a short explanation and the moves for this cube:

1. White cross
2. White corners (first layer done)
3. Middle-layer edges
4. Yellow cross
5. Yellow edges matched to sides
6. Yellow corners in the right place
7. Yellow corners twisted (cube solved)

We write this solver ourselves (a few hundred lines on top of `cube`):
- It's simple and fully deterministic, so it can be tested thoroughly.
- It lets every move carry a stage label and a reason ("This pairs the white-red-green corner").
- Existing libraries mostly do CFOP, an intermediate method. `@moishy/cfop` (very new) and `@wodzik/cubecore` can back an **Intermediate (CFOP)** mode later.

### Move captions

Beginners don't know notation, so every move shows both: **R′** and "Turn the right side toward you". The captions come from a fixed table of 18 face moves in both languages. Captions are written from the user's point of view with the front face toward them.

## 7. Hands-free timer (phase 4, after a spike)

### How it should work

1. The user sets the scrambled cube down or holds it still. The timer shows "Ready" once a cube is seen.
2. Optional 15-second inspection countdown.
3. **Start** when the hands move from rest onto the cube and the cube starts moving.
4. **Stop** when all visible faces each show a single color for about 3 frames in a row and the cube is still, or the hands release it.
5. The result is saved instantly with a "camera-timed" label.

**Time display option.** A toggle on the timer screen (also in Settings, remembered between visits):
- **Show time** (default): the time counts up on screen during the solve.
- **Hide until finished**: during the solve the screen shows only "Solving…" and a pulsing dot, so the user isn't distracted or pressured by the clock. The time is revealed the moment the solve stops.

Both the camera timer and the tap-timer fallback support it.

### Known limits to test in the spike

- **Resolution.** At 30 fps a frame is ~33 ms, plus detection delay, so timing is ±0.1 s at best. That's fine for practice; it isn't competition-grade.
- **Hidden faces.** The camera sees at most 3 faces, so a cube with only the hidden faces unsolved could stop the timer early. Mitigation: require the user to show two opposite views, or accept that the cube is "probably solved" and let the user undo a false stop.
- **Hands blocking stickers.** Detection only stops when the hands release, or when faces are clearly visible.

### Spike go/no-go criteria

Build the full feature only if a prototype, across 3 devices and 2 lighting conditions:
- stops within 0.3 s of the real finish in ≥90% of 30 test solves, and
- has fewer than 1 false stop per 20 solves.

Otherwise it ships as a normal tap timer (tap the screen to start and stop), with camera stop marked experimental.

## 8. Visual design: Toy box

The design system will be saved as `design-system/MASTER.md` (the ui-ux-pro-max skill's pattern) in phase 0, starting from these tokens. Main rule: **cube colors belong to the cube.** The interface uses cream, ink, and one accent (cube orange), so stickers are always the most colorful thing on screen.

### Color tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FFF4E2` cream | `#1A1612` warm charcoal | Page |
| `surface` | `#FFFBF3` | `#251F19` | Cards, sheets |
| `ink` | `#1F1A14` | `#FFF4E2` | Text, chunky outlines |
| `ink-muted` | `#6B5E50` | `#C9BBA8` | Secondary text (≥4.5:1 on bg) |
| `accent` | `#FF6A13` | `#FF7A2B` | Primary button fill, progress |
| `on-accent` | `#1F1A14` | `#1A1612` | Text on accent (ink on orange ≈ 6:1; white would fail) |
| `accent-soft` | `#FFE3CC` | `#3A2A1C` | Chips, highlights |
| `focus` | `#0051BA` | `#6FA8FF` | Focus rings (blue, so it doesn't blend with orange) |
| `success` | `#00754A` | `#4CD39A` | Text-safe green |
| `danger` | `#C8102E` | `#FF6B7D` | Errors |

Cube sticker colors (used only for stickers): white `#F4F2EC`, yellow `#FFD500`, red `#C8102E`, orange `#FF5800`, blue `#0051BA`, green `#009E60`.

### Type

- **Headings:** Baloo 2 (600–700). It's rounded, chunky and friendly, and supports Vietnamese. Fredoka from the mockup has no Vietnamese characters, so it was swapped out.
- **Body:** Nunito (400/700), supports Vietnamese, 16px minimum, line-height 1.5–1.6.
- **Numbers (timer, move counts):** JetBrains Mono with tabular figures, so digits don't jump.

### Shape and motion

- Outlines 2.5px in `ink`. Cards 16–18px radius, buttons 12px.
- Primary button: a thicker bottom border (5px) that shrinks to 2.5px on press, giving a physical "click". No blurry drop shadows, no gradients, no glassmorphism.
- Icons: Lucide, one stroke width throughout. No emoji as icons.
- Motion 150–300ms with ease-out on enter; cube move animation speed set by the user. `prefers-reduced-motion` turns off celebration and page transitions and makes cube moves snap.

### Accessibility checklist (from the skill's priorities)

- Text contrast ≥4.5:1 in both themes; checked with a contrast tool in CI.
- Touch targets ≥44×44px with ≥8px gaps; big Back/Next buttons in the guided solve.
- Never color alone: sticker letters, stage names, error text.
- Visible focus rings; full keyboard control of the guided solve.
- Captions announced through an `aria-live` region so screen-reader users get each move.

## 9. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Build | Vite + React + TypeScript | Fast SPA. No server rendering is needed, since the app is camera-first. |
| Styling | Tailwind CSS v4 with CSS-variable tokens | Tokens map directly to the table above, and themes switch through variables. |
| Routing | React Router | One URL per screen. |
| State | Zustand | Small, simple stores for scan / solve / settings. |
| i18n | i18next + react-i18next | EN / VI JSON files; language detection with a manual switch. |
| 3D cube | cubing.js `TwistyPlayer` | Animated, draggable cube with standard notation, ready-made. A custom react-three-fiber cube is a later option if we need more Toy box styling. |
| Solvers | `cubejs` (Kociemba) + own LBL solver, in a Web Worker | See section 6. |
| Vision | Own TypeScript module; ONNX Runtime Web and MediaPipe Tasks in phase 4 | See section 5. |
| On-device data | IndexedDB (via `idb-keyval`) | Guest history. |
| Accounts | Supabase Auth (email magic link + Google) + Postgres with row-level security | Free tier, no server code to maintain. |
| Install | PWA (vite-plugin-pwa) | Home-screen install, works offline after the first visit (except sign-in). |
| Tests | Vitest (unit), Playwright (end-to-end, with a fake camera video) | See section 11. |
| Hosting | Vercel or Cloudflare Pages | Static hosting over HTTPS, which the camera requires. |

## 10. Accounts and data

- **Signed out:** settings and history live in IndexedDB on the device.
- **Signing in:** the user is offered to copy on-device history into their account.
- **Tables:**
  - `profiles` (id, display name, language, theme)
  - `solves` (id, user_id, kind = guided | timer, mode = fastest | teach, move_count, duration_ms, camera_timed, created_at)
- **Row-level security:** users can only read and write their own rows.
- **Never stored or sent:** camera frames, photos. The cube state isn't uploaded either, unless we later add "save this cube".
- **Account deletion** is a button in Settings that deletes the user's rows and auth record.

## 11. Testing

- **`cube`:** validation cases (wrong color counts, impossible corner twist, edge flip, swapped pair).
- **`solver`:**
  - Property test: for 1,000 random valid states, applying the returned moves gives a solved cube.
  - Fastest mode solutions stay under 23 moves.
  - Every LBL stage leaves the cube in that stage's expected pattern.
- **`vision`:**
  - A fixture set of ~60 face photos: 3 cubes, warm / cool / dim light, front and back cameras.
  - Target ≥95% of stickers right before manual fixes, and 100% of faces right after balanced assignment, in normal light.
  - This set grows whenever a bug is found.
- **End-to-end:** Playwright with Chromium's fake camera (`--use-file-for-fake-video-capture`) plays a recorded scan video through the full flow to the solved screen. Also: the hand-entry flow, language switch, and theme switch.
- **Manual device matrix:** iPhone Safari, Android Chrome, Windows Chrome, macOS Safari. Portrait and landscape; 375px minimum width.

## 12. Phases

Ordered so the riskiest unknown (camera reliability) doesn't block a usable product: phase 1 already works with colors entered by hand.

| Phase | Delivers | Done when |
|---|---|---|
| 0. Foundations | Vite app, design tokens light/dark, `design-system/MASTER.md`, fonts, i18n EN/VI, routing, nav, Home | Home renders in both themes and languages; contrast checks pass |
| 1. Solve core | `cube` model and validation, hand-entry net, Fastest solver in a worker, 3D guided solve with captions | A user can enter a scrambled cube by hand and solve it on screen, on phone and laptop |
| 2. Camera scan | `camera` + `vision`, scan screen with guide grid, Check colors screen | Fixture accuracy targets met; scanning a real cube takes <60 s on 2 phones and 1 laptop |
| 3. Teach me + accounts | LBL solver with stage explanations, mode picker, history, Supabase sign-in and sync | A first-time cuber finishes a Teach me solve in a hallway test; history syncs across two devices |
| 4. Timer | Spike (section 7) → camera timer, or tap timer if the spike fails | Go/no-go criteria evaluated and recorded; the chosen timer ships |
| 5. Polish and launch | PWA, offline, SEO for the landing page, analytics without personal data, launch | Lighthouse ≥90 on performance and accessibility on mobile |

## 13. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Red/orange and white/yellow confusion in bad light | Wrong cube state, unsolvable | Center anchoring, balanced assignment, unsure-sticker outlines, easy tap-to-fix, letter labels |
| Low-quality phone front cameras | Slow or failed scans | Allow the back camera; capture when steady; glare warning |
| User turns the cube the wrong way while following steps | Lost mid-solve | Clear captions plus 3D animation, Back/Replay, and "Something's off" to rescan from the current state |
| Camera timer unreliable | Feature can't ship as imagined | Spike with go/no-go criteria; tap-timer fallback |
| AGPL model licences | Forced to open-source | Only Apache-licensed models (section 5) |
| cubing.js API changes (pre-1.0) | Breakage on upgrade | Pin the version; keep it behind our `solver` and `player` wrappers |

## 14. Open questions

1. Name and logo for the site.
2. Should the code be open-source? If yes under AGPL, Ultralytics YOLO becomes an option for the timer detector.
3. Hosting preference (Vercel vs Cloudflare Pages), and whether you already have a Supabase account.
