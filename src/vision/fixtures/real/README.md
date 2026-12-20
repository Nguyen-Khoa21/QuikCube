# Real scan fixtures

Each `.json` file here is one real scan: the 54 colors the camera sampled and the
colors the cube really has. `src/vision/real-fixtures.test.ts` checks every file:

- at least 95% of stickers right by nearest center alone (before balanced assignment)
- every sticker right after balanced assignment

Files hold sampled colors only, never images.

## Recording one

1. Run `npm run dev:phone` and open the `https://` Network address on the device
   (accept the self-signed certificate warning once). On a laptop, `npm run dev`
   and `http://localhost:5173` is enough.
2. Scan a cube. On **Check the colors**, fix every wrong sticker until the screen
   matches the real cube and says it looks like a real cube.
3. Press **Download scan data** (dev builds only).
4. Open the file and fill in `lighting`, for example `"phone A, back camera, warm ceiling bulb"`.
5. Rename it `<device>-<camera>-<light>-<n>.json`, for example `pixel7-back-warm-1.json`,
   and move it into this folder.
6. Run `npx vitest run src/vision/real-fixtures.test.ts`.
