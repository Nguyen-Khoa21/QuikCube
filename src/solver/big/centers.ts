import { applyMoves, movePermutation } from '../../cube/geometry'
import type { Face } from '../../cube/types'
import { ALL_MOVES, WIDE_MOVES } from '../../moves'
import { orderedMoves, sameAxisAllowed } from './moves'

/**
 * Puts all movable centers on their own faces, in three steps. Each step only uses turns that keep the
 * steps before it done:
 *   1. right and left colors onto the right and left faces, in any order
 *   2. front and back colors onto front and back, so top and bottom colors land on top and bottom
 *   3. everything home
 * On a 5x5 the right and left faces are already finished in step 2, which makes step 3 much smaller.
 *
 * Step 2 also leaves an even number of single-slice quarter turns behind. That is what keeps a flipped
 * pair of edges (a case no 3x3 can have) from turning up at the end.
 *
 * Centers come in groups of 24 that never mix: one group on a 4x4, two on a 5x5. What matters about a
 * group is stored as 24 bits, one per place, that say whether the center there has one of the colors
 * being placed. Lookup tables hold the fewest turns needed for every arrangement of part of the centers.
 * With one group the solver just walks down the table. With two it searches, using the tables to tell
 * which arrangements are close.
 */

export type BigSize = 4 | 5

/** Places are numbered 4 per face in this order, so each pair of opposite faces is one byte. */
const PLACE_FACES: readonly Face[] = ['U', 'D', 'R', 'L', 'F', 'B']
const FACE_ORDER = 'URFDLB'

/** Row and column of the four places on each face, for each group. */
const GROUPS: Record<BigSize, readonly (readonly (readonly [number, number])[])[]> = {
  4: [[[1, 1], [1, 2], [2, 1], [2, 2]]],
  5: [
    [[1, 1], [1, 3], [3, 1], [3, 3]],
    [[1, 2], [2, 1], [2, 3], [3, 2]],
  ],
}

/** What a turn does to 24 bits, as one lookup per byte. */
type BitTurn = Int32Array

function turnBits(table: BitTurn, bits: number): number {
  return table[bits & 255] | table[256 + ((bits >> 8) & 255)] | table[512 + (bits >> 16)]
}

function makeBitTurn(places: readonly number[], source: readonly number[]): BitTurn {
  const table = new Int32Array(768)
  const goesTo = new Int32Array(24)
  places.forEach((sticker, to) => (goesTo[places.indexOf(source[sticker])] = to))
  for (let byte = 0; byte < 3; byte++) {
    for (let value = 0; value < 256; value++) {
      let out = 0
      for (let bit = 0; bit < 8; bit++) if (value & (1 << bit)) out |= 1 << goesTo[byte * 8 + bit]
      table[byte * 256 + value] = out
    }
  }
  return table
}

const COUNT_BITS = Uint8Array.from({ length: 256 }, (_, v) => v.toString(2).replaceAll('0', '').length)

/** Numbers the ways to choose 4 of 8 bits from 0 to 69. */
const FOUR_OF_EIGHT = new Int32Array(256).fill(-1)
{
  let next = 0
  for (let v = 0; v < 256; v++) if (COUNT_BITS[v] === 4) FOUR_OF_EIGHT[v] = next++
}

/** Numbers the ways to choose 8 of 24 bits from 0 to 735470, as one lookup per byte. */
const EIGHT_OF_24 = (() => {
  const choose = Array.from({ length: 25 }, () => new Array<number>(10).fill(0))
  for (let n = 0; n <= 24; n++) {
    choose[n][0] = 1
    for (let k = 1; k < 10 && n > 0; k++) choose[n][k] = choose[n - 1][k - 1] + choose[n - 1][k]
  }
  const table = new Int32Array(3 * 9 * 256)
  for (let byte = 0; byte < 3; byte++) {
    for (let before = 0; before < 9; before++) {
      for (let value = 0; value < 256; value++) {
        let rank = 0
        let k = before
        for (let bit = 0; bit < 8 && k < 9; bit++) if (value & (1 << bit)) rank += choose[byte * 8 + bit][++k]
        table[(byte * 9 + before) * 256 + value] = rank
      }
    }
  }
  return table
})()

function rankEightOf24(bits: number): number {
  const low = bits & 255
  const middle = (bits >> 8) & 255
  const before = COUNT_BITS[low]
  return EIGHT_OF_24[low] + EIGHT_OF_24[(9 + before) * 256 + middle] + EIGHT_OF_24[(18 + before + COUNT_BITS[middle]) * 256 + (bits >> 16)]
}

const EIGHT_OF_16 = new Int32Array(65536).fill(-1)
{
  let next = 0
  for (let v = 0; v < 65536; v++) if (COUNT_BITS[v & 255] + COUNT_BITS[v >> 8] === 8) EIGHT_OF_16[v] = next++
}

const topBottom = (bits: number) => FOUR_OF_EIGHT[bits & 255]
const rightLeft = (bits: number) => FOUR_OF_EIGHT[(bits >> 8) & 255]
const frontBack = (bits: number) => FOUR_OF_EIGHT[bits >> 16]
/** For step 2, when the right and left faces hold none of the colors being placed. */
const outsideRightLeft = (bits: number) => EIGHT_OF_16[(bits & 255) | ((bits >> 8) & 0xff00)]

/** What a step follows: which places of one group have one of these colors, and where they should end up. */
type Tracker = { group: number; colors: readonly Face[]; goal: number }

type Table = {
  size: number
  /** Which of the step's trackers it looks at. */
  watches: readonly number[]
  /** Table position for an arrangement. `odd` is 1 after an odd number of single-slice quarter turns. */
  index: (bits: readonly number[], odd: number) => number
}

type Step = { moves: readonly string[]; tracksOdd: boolean; trackers: readonly Tracker[]; tables: readonly Table[] }

const WIDE_HALF = ['Uw2', 'Rw2', 'Fw2', 'Dw2', 'Lw2', 'Bw2']
const EVERY_MOVE = orderedMoves([...ALL_MOVES, ...WIDE_MOVES])
const STEP_2_MOVES = orderedMoves([...ALL_MOVES, ...WIDE_HALF, 'Rw', "Rw'", 'Lw', "Lw'"])

const ON_RIGHT_LEFT = 0x00ff00
const ON_FRONT_BACK = 0xff0000

const STEPS: Record<BigSize, readonly Step[]> = {
  4: [
    {
      moves: EVERY_MOVE,
      tracksOdd: false,
      trackers: [{ group: 0, colors: ['R', 'L'], goal: ON_RIGHT_LEFT }],
      tables: [{ size: 735471, watches: [0], index: ([a]) => rankEightOf24(a) }],
    },
    {
      moves: STEP_2_MOVES,
      tracksOdd: true,
      trackers: [{ group: 0, colors: ['F', 'B'], goal: ON_FRONT_BACK }],
      tables: [{ size: 12870 * 2, watches: [0], index: ([a], odd) => outsideRightLeft(a) * 2 + odd }],
    },
    {
      moves: orderedMoves([...ALL_MOVES, ...WIDE_HALF]),
      tracksOdd: false,
      trackers: [{ group: 0, colors: ['U', 'R', 'F'], goal: 0x0f0f0f }],
      tables: [{ size: 70 ** 3, watches: [0], index: ([a]) => (topBottom(a) * 70 + rightLeft(a)) * 70 + frontBack(a) }],
    },
  ],
  5: [
    {
      moves: EVERY_MOVE,
      tracksOdd: false,
      trackers: [0, 1].map((group) => ({ group, colors: ['R', 'L'], goal: ON_RIGHT_LEFT })),
      tables: [0, 1].map((g) => ({ size: 735471, watches: [g], index: (bits) => rankEightOf24(bits[g]) })),
    },
    {
      moves: STEP_2_MOVES,
      tracksOdd: true,
      trackers: [
        ...[0, 1].map((group): Tracker => ({ group, colors: ['F', 'B'], goal: ON_FRONT_BACK })),
        ...[0, 1].map((group): Tracker => ({ group, colors: ['R'], goal: 0x000f00 })),
      ],
      tables: [
        ...[0, 1].map((g): Table => ({
          size: 12870 * 70,
          watches: [g, 2 + g],
          index: (bits) => outsideRightLeft(bits[g]) * 70 + rightLeft(bits[2 + g]),
        })),
        ...[0, 1].map((g): Table => ({ size: 12870 * 2, watches: [g], index: (bits, odd) => outsideRightLeft(bits[g]) * 2 + odd })),
        { size: 70 ** 2, watches: [2, 3], index: (bits) => rightLeft(bits[2]) * 70 + rightLeft(bits[3]) },
      ],
    },
    {
      // Turning the right and left faces does nothing for the centers that are left.
      moves: orderedMoves([...ALL_MOVES.filter((m) => m[0] !== 'R' && m[0] !== 'L'), 'Rw2', 'Lw2']),
      tracksOdd: false,
      trackers: [0, 1].map((group) => ({ group, colors: ['U', 'F'], goal: 0x0f000f })),
      // The two groups only move together, so each table looks at three of the four halves at once.
      tables: [
        ([a, b]: readonly number[]) => (topBottom(a) * 70 + topBottom(b)) * 70 + frontBack(a),
        ([a, b]: readonly number[]) => (topBottom(a) * 70 + topBottom(b)) * 70 + frontBack(b),
        ([a, b]: readonly number[]) => (frontBack(a) * 70 + frontBack(b)) * 70 + topBottom(a),
        ([a, b]: readonly number[]) => (frontBack(a) * 70 + frontBack(b)) * 70 + topBottom(b),
      ].map((index) => ({ size: 70 ** 3, watches: [0, 1], index })),
    },
  ],
}

const isOddTurn = (move: string) => (move[1] === 'w' && !move.endsWith('2') ? 1 : 0)
const UNSEEN = 255

type StepTables = {
  /** turns[tracker][move] */
  turns: BitTurn[][]
  /** Fewest turns to the goal, one list per table. */
  distances: Uint8Array[]
}
type SizeTables = {
  /** Sticker numbers of the 24 places of each group. */
  groups: number[][]
  steps: StepTables[]
}

const tableCache = new Map<BigSize, SizeTables>()

function buildTables(size: BigSize): SizeTables {
  const known = tableCache.get(size)
  if (known) return known
  const groups = GROUPS[size].map((cells) =>
    PLACE_FACES.flatMap((face) => cells.map(([r, c]) => (FACE_ORDER.indexOf(face) * size + r) * size + c)),
  )
  const steps = STEPS[size].map((step) => {
    const byGroup = groups.map((places) => step.moves.map((move) => makeBitTurn(places, movePermutation(move, size))))
    const turns = step.trackers.map((t) => byGroup[t.group])
    return { turns, distances: step.tables.map((table) => fewestTurns(step, table, turns)) }
  })
  const tables = { groups, steps }
  tableCache.set(size, tables)
  return tables
}

/** Fewest turns from every arrangement in a table to the step's goal, found by working outwards from it. */
function fewestTurns(step: Step, table: Table, turns: readonly (readonly BitTurn[])[]): Uint8Array {
  const distance = new Uint8Array(table.size).fill(UNSEEN)
  const odd = step.moves.map((m) => (step.tracksOdd ? isOddTurn(m) : 0))
  const goal = step.trackers.map((t) => t.goal)
  // Only the centers this table looks at need following.
  const watched = goal.flatMap((_, t) => (table.watches.includes(t) ? [t] : []))
  const width = watched.length + 1
  // Every arrangement joins the queue once: its bits, then its oddness.
  const queue = new Int32Array(table.size * width)
  const bits = [...goal]
  watched.forEach((t, k) => (queue[k] = goal[t]))
  distance[table.index(goal, 0)] = 0
  let end = width
  for (let at = 0; at < end; at += width) {
    for (let k = 0; k < width - 1; k++) bits[watched[k]] = queue[at + k]
    const next = distance[table.index(bits, queue[at + width - 1])] + 1
    for (let m = 0; m < odd.length; m++) {
      for (let k = 0; k < width - 1; k++) bits[watched[k]] = turnBits(turns[watched[k]][m], queue[at + k])
      const toOdd = queue[at + width - 1] ^ odd[m]
      const i = table.index(bits, toOdd)
      if (distance[i] !== UNSEEN) continue
      distance[i] = next
      for (let k = 0; k < width - 1; k++) queue[end + k] = bits[watched[k]]
      queue[end + width - 1] = toOdd
      end += width
    }
  }
  return distance
}

/** Builds the lookup tables for a size (once). */
export function initCenters(size: BigSize): void {
  buildTables(size)
}

/** How many arrangements the search keeps after each turn. With one group the tables are exact, so few will do. */
const KEEP: Record<BigSize, number> = { 4: 20, 5: 1500 }
const MOST_TURNS = 30

/** One generation of the search: arrangement i was reached from `from[i]` of the generation before by `move[i]`. */
type Generation = { bits: Int32Array[]; odd: Uint8Array; move: Uint8Array; from: Int32Array; score: Uint8Array; count: number }

function makeGeneration(room: number, groupCount: number): Generation {
  return {
    bits: Array.from({ length: groupCount }, () => new Int32Array(room)),
    odd: new Uint8Array(room),
    move: new Uint8Array(room),
    from: new Int32Array(room),
    score: new Uint8Array(room),
    count: 0,
  }
}

/** Keeps the `keep` arrangements with the lowest scores. */
function keepBest(all: Generation, keep: number): Generation {
  const starts = new Int32Array(257)
  for (let i = 0; i < all.count; i++) starts[all.score[i] + 1]++
  for (let s = 0; s < 256; s++) starts[s + 1] += starts[s]
  const count = Math.min(keep, all.count)
  const best = makeGeneration(count, all.bits.length)
  best.count = count
  for (let i = 0; i < all.count; i++) {
    const to = starts[all.score[i]]++
    if (to >= count) continue
    all.bits.forEach((list, g) => (best.bits[g][to] = list[i]))
    best.odd[to] = all.odd[i]
    best.move[to] = all.move[i]
    best.from[to] = all.from[i]
    best.score[to] = all.score[i]
  }
  return best
}

/**
 * Finds a short list of moves that finishes one step: tries every turn on every arrangement it has kept,
 * then keeps the ones that look closest to done.
 */
function solveStep(step: Step, { turns, distances }: StepTables, start: readonly number[], startOdd: number, keep: number): string[] {
  const width = start.length
  const moveCount = step.moves.length
  const odd = step.moves.map((m) => (step.tracksOdd ? isOddTurn(m) : 0))
  const allowed = step.moves.map((last) => step.moves.map((next) => sameAxisAllowed(last, next)))

  const first = makeGeneration(1, width)
  start.forEach((bits, t) => (first.bits[t][0] = bits))
  first.odd[0] = startOdd
  first.count = 1
  const generations = [first]
  const all = makeGeneration(keep * moveCount, width)
  const bits = [...start]
  const seen = new Set<string | number>()

  for (let length = 0; length <= MOST_TURNS; length++) {
    const kept = generations[length]
    for (let i = 0; i < kept.count; i++) {
      if (kept.odd[i] !== 0 || kept.bits.some((list, t) => list[i] !== step.trackers[t].goal)) continue
      const path: string[] = []
      for (let at = i, k = length; k > 0; at = generations[k].from[at], k--) path.unshift(step.moves[generations[k].move[at]])
      return path
    }
    all.count = 0
    for (let i = 0; i < kept.count; i++) {
      for (let m = 0; m < moveCount; m++) {
        if (length > 0 && !allowed[kept.move[i]][m]) continue
        const nextOdd = kept.odd[i] ^ odd[m]
        for (let t = 0; t < width; t++) bits[t] = turnBits(turns[t][m], kept.bits[t][i])
        // Two groups of 24 bits fit in one number. The other trackers rarely differ when these don't.
        const key = (width > 1 ? bits[0] * 0x1000000 + bits[1] : bits[0]) * 2 + nextOdd
        const fullKey = width > 2 ? `${key},${bits[2]},${bits[3]}` : key
        if (seen.has(fullKey)) continue
        seen.add(fullKey)
        let most = 0
        let total = 0
        for (let k = 0; k < distances.length; k++) {
          const left = distances[k][step.tables[k].index(bits, nextOdd)]
          total += left
          if (left > most) most = left
        }
        if (most === UNSEEN) continue
        const at = all.count++
        for (let t = 0; t < width; t++) all.bits[t][at] = bits[t]
        all.odd[at] = nextOdd
        all.move[at] = m
        all.from[at] = i
        all.score[at] = most + total
      }
    }
    generations.push(keepBest(all, keep))
  }
  throw new Error('Centers cannot be solved')
}

/**
 * Moves that bring every center home. `facelets` is any list of face letters in sticker order.
 * `oddWings` is 1 when the wings need an odd number of single-slice quarter turns; the moves then leave
 * them needing an even number.
 */
export function solveCenters(facelets: readonly string[], size: BigSize, oddWings: number, keep = KEEP[size]): string[] {
  const tables = buildTables(size)
  const moves: string[] = []
  let state = [...facelets]
  let odd = oddWings
  STEPS[size].forEach((step, s) => {
    const start = step.trackers.map(({ group, colors }) =>
      tables.groups[group].reduce((sum, sticker, i) => sum | (colors.includes(state[sticker] as Face) ? 1 << i : 0), 0),
    )
    const found = solveStep(step, tables.steps[s], start, step.tracksOdd ? odd : 0, keep)
    for (const move of found) odd ^= isOddTurn(move)
    state = applyMoves(state, found, size)
    moves.push(...found)
  })
  return moves
}
