# QuikCube: 4x4 and 5x5 cubes

Approved 2026-12-31. Extends the [cube solver design](2026-12-20-cube-solver-design.md).

## Goal

Let people choose a 3x3, 4x4 or 5x5 cube, then take the same path for all three: scan or enter colors,
check them, solve, and follow the moves one at a time.

## What the user sees

- **Home** has a cube size choice above "Solve my cube". The default is 3x3 and the last choice is remembered.
- **Scan** and **Enter by hand** use a grid of the chosen size.
- **Check the colors** uses the right limits (9, 16 or 25 of each color) and finds pieces that cannot exist.
- **Guided solve** shows a 3D cube of the right size. Big cubes also show the stage: centers, edges, finish like a 3x3.
- Big cubes use outer turns (`R`) and two-layer turns (`Rw`) only. Both have a caption in English and Vietnamese.

### 4x4 has no fixed center

A 4x4 has no sticker that tells you which face is which. So:

- The user starts with any side and follows the 3D turn hints. Hints talk about sides, not center colors.
- Nothing is locked in the color editor.
- Colors are read by comparing all 96 stickers with each other.
- The usual color layout is assumed: white opposite yellow, green opposite blue, red opposite orange.
- The solver compares all 24 ways the finished cube could be held, works out the best three in full, and keeps the
  shortest. The first step of the guided solve asks the user to hold the cube like the one on screen.
- If the user turned the cube the other way round while scanning, the left and right sides come out exchanged.
  QuikCube notices, because the pieces would be impossible, and swaps them back.

5x5 has fixed centers and works like 3x3.

## Cube model

The size is worked out from the number of stickers (54, 96 or 150). Stickers keep the `U R F D L B` order,
row by row, in the same layout the 3x3 already uses. `cube/geometry.ts` gives every sticker a 3D position and
derives all turns from it, so no turn table is typed in by hand.

Checks per size:

| Check | 3x3 | 4x4 | 5x5 |
|---|---|---|---|
| Color counts, impossible or repeated corners | yes | yes | yes |
| Single edges: impossible or repeated | yes | none | yes |
| Paired edges ("wings"): impossible or repeated | none | yes | yes |
| Corner twist | yes | yes | yes |
| Edge flip, two swapped pieces | yes | always possible | yes, on single edges |

## Solver

There is no ready-made JavaScript solver for these sizes, so QuikCube has its own. It reduces the cube to a 3x3:

1. **Centers**, in steps guided by lookup tables: left and right colors onto left and right, then front and back
   colors onto front and back, then every center home. On 5x5 the left and right centers are finished during the
   second step.
2. **Edges**: a beam search over ready-made sequences that pair edges and keep the centers solved.
3. **Finish**: read the cube as a 3x3 and use the existing 3x3 solver.

4x4 has two "parity" cases a 3x3 cannot have: a flipped edge and two swapped edges. Neither needs a separate fix at
the end. The centers step avoids the first, and the edge search only accepts results without the second.

Measured on 204 random scrambles of each size, on a desktop computer with six solvers running at once:

| | 4x4 | 5x5 |
|---|---|---|
| Moves, average (range) | about 61 (53 to 71) | about 103 (94 to 113) |
| Time per solve, average (slowest) | 2.0 s (3.2 s) | 2.0 s (3.8 s) |
| Building the lookup tables, once per visit | 4 to 5 s | 8 to 9 s |

The tables start building while the user is still entering or checking colors, so some or all of that wait is hidden.

Every solution is replayed on the starting cube before it is returned. If it does not solve the cube, the user gets
the usual "something went wrong" message instead of wrong moves. All of this runs in the existing worker.

## Testing

- Turns are checked against the `cubing` library's own 4x4 and 5x5.
- Hundreds of random 4x4 and 5x5 scrambles are solved and replayed.
- Fake-camera browser tests go from size choice to a solved cube for both sizes.
- All 3x3 tests keep passing.
- Reading colors from a real 4x4 or 5x5 needs a person with the cube; it cannot be checked automatically.

## Not included

- 2x2, 6x6 and larger, and other puzzles.
- 4x4 cubes with an unusual color layout.
