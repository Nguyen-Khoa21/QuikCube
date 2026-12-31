import { cornerFacelets, edgeFacelets, wingFacelets, CORNER_COLORS } from '../../cube/facelets'
import { movePermutation } from '../../cube/geometry'
import { ALL_MOVES, invertMove } from '../../moves'
import type { BigSize } from './centers'
import { mergeMoves, quarterTurns } from './moves'

/**
 * Pairs up the edges without disturbing the centers.
 *
 * The solver works with ready-made sequences: turn two layers (`Rw`), do a few outer turns that swap an
 * edge in the shifted layer, and turn the two layers back (`Rw'`). The outer turns in between always
 * leave the four faces around the wide turn as they were, so every center comes back home.
 *
 * It then searches for the cheapest chain of sequences, always continuing from the most promising
 * positions of each length.
 */

/**
 * A "bond" is two pieces that belong together: two wings on a 4x4, or a wing and a middle on a 5x5. The
 * cube has 12 or 24 places for one, each written as a pair of place numbers.
 */
type Sequence = {
  moves: readonly string[]
  /** For each wing place, where its piece comes from. `middles` does the same for the middle edges. */
  wings: Uint8Array
  middles: Uint8Array
  /** Whether it swaps an odd number of corners. */
  odd: number
  firstLayer: string
  lastLayer: string
  firstTurns: number
  lastTurns: number
}

type EdgeModel = {
  size: BigSize
  /** The place on the other side of the same edge. */
  partner: Uint8Array
  /** The places of each bond, as a flat list. */
  bonds: readonly number[]
  sequences: Sequence[]
  /**
   * What each sequence does to bonds, packed together for speed. From `starts[2i]`: the bonds that
   * sequence i breaks up. From `starts[2i + 1]`: the places it brings together instead.
   */
  changes: Uint8Array
  starts: Uint32Array
}

const SIDES: Record<string, string> = { U: 'RFLB', D: 'RFLB', R: 'UFDB', L: 'UFDB', F: 'URDL', B: 'URDL' }
const OPPOSITE: Record<string, string> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }
const TURNS = ['', '2', "'"]

/** Outer turns to do while two layers around `face` are shifted. */
function inserts(face: string): { short: string[][]; long: string[][] } {
  const short: string[][] = []
  const long: string[][] = []
  const other = OPPOSITE[face]
  for (const side of SIDES[face]) {
    for (const a of TURNS.map((t) => side + t)) {
      const back = invertMove(a)
      for (const t of TURNS) {
        short.push([a, face + t, back], [a, other + t, back])
        for (const u of TURNS) long.push([a, face + t, other + u, back])
      }
      for (const next of SIDES[face]) {
        if (next === side || next === OPPOSITE[side]) continue
        for (const t of TURNS) long.push([a, next + t, back, invertMove(next + t)])
        // Flips one edge in place, which the last two unpaired edges often need.
        if (a.endsWith('2')) continue
        for (const t of ['', "'"]) {
          for (const u of ['', "'"]) long.push([a, face + t, back, next + u, back, invertMove(next + u), a])
        }
      }
    }
  }
  return { short, long }
}

const models = new Map<BigSize, EdgeModel>()

/** Prepares the sequences for a size (once). */
export function initEdges(size: BigSize): EdgeModel {
  const known = models.get(size)
  if (known) return known
  const places = wingFacelets(size)
  const placeOf = new Map(places.flatMap(([a], p) => [[a, p] as const]))
  const faceOf = (sticker: number) => Math.floor(sticker / (size * size))
  const partner = Uint8Array.from(places, ([a, b]) =>
    places.findIndex(([c, d]) => faceOf(c) === faceOf(b) && faceOf(d) === faceOf(a)),
  )
  const wingTurns = new Map<string, Uint8Array>()
  for (const move of ALL_MOVES) {
    const wide = move[0] + 'w' + move.slice(1)
    for (const m of [move, wide]) {
      const source = movePermutation(m, size)
      wingTurns.set(m, Uint8Array.from(places, ([a]) => placeOf.get(source[a])!))
    }
  }
  const follow = (moves: readonly string[]) => {
    let from = Uint8Array.from({ length: 24 }, (_, i) => i)
    for (const move of moves) {
      const turn = wingTurns.get(move)!
      from = Uint8Array.from(turn, (p) => from[p])
    }
    return from
  }

  const sequences = new Map<string, Sequence>()
  const add = (moves: readonly string[]) => {
    const wings = follow(moves)
    // Middle edges only move with the outer layer.
    const middles = follow(moves.map((m) => m.replace('w', '')))
    const key = size === 4 ? wings.join() : `${wings.join()} ${middles.join()}`
    const before = sequences.get(key)
    if (before && before.moves.length <= moves.length) return
    const first = moves[0]
    const last = moves[moves.length - 1]
    sequences.set(key, {
      moves,
      wings,
      middles,
      odd: moves.reduce((sum, m) => sum + quarterTurns(m), 0) % 2,
      firstLayer: first.replace(/['2]$/, ''),
      lastLayer: last.replace(/['2]$/, ''),
      firstTurns: quarterTurns(first),
      lastTurns: quarterTurns(last),
    })
  }
  for (const face of 'URFDLB') {
    const { short, long } = inserts(face)
    for (const t of TURNS) {
      const open = `${face}w${t}`
      const close = invertMove(open)
      for (const middle of [...short, ...long]) add([open, ...middle, close])
      for (const setup of ALL_MOVES) {
        if (setup[0] === face) continue
        for (const middle of short) add([setup, open, ...middle, close])
      }
    }
  }

  const bonds = size === 4
    ? [...partner].flatMap((q, p) => (p < q ? [p, q] : []))
    : [...partner].flatMap((_, p) => [p, p])
  const useful: Sequence[] = []
  const changes: number[] = []
  const starts: number[] = []
  for (const sequence of sequences.values()) {
    const { wings, middles } = sequence
    const joined: number[] = []
    for (let i = 0; i < bonds.length; i += 2) {
      const a = wings[bonds[i]]
      const b = size === 4 ? wings[bonds[i + 1]] : middles[bonds[i + 1]]
      if (b !== (size === 4 ? partner[a] : a)) joined.push(a, b)
    }
    if (joined.length === 0) continue
    useful.push(sequence)
    const touched = new Set(size === 4 ? joined.map((p) => Math.min(p, partner[p])) : joined.filter((_, i) => i % 2 === 0))
    starts.push(changes.length)
    for (const p of touched) changes.push(p, size === 4 ? partner[p] : p)
    starts.push(changes.length)
    changes.push(...joined)
  }
  starts.push(changes.length)
  const model = { size, partner, bonds, sequences: useful, changes: Uint8Array.from(changes), starts: Uint32Array.from(starts) }
  models.set(size, model)
  return model
}

/** Which piece is at each place, named by the place it belongs to. */
function readPieces(facelets: readonly string[], size: BigSize): { wings: Uint8Array; middles: Uint8Array } {
  const places = wingFacelets(size)
  const faceOf = (sticker: number) => 'URFDLB'[Math.floor(sticker / (size * size))]
  const home = new Map(places.map(([a, b], p) => [faceOf(a) + faceOf(b), p]))
  const wings = Uint8Array.from(places, ([a, b]) => home.get(facelets[a] + facelets[b])!)
  const middles = new Uint8Array(24)
  for (const [a, b] of edgeFacelets(size)) {
    middles[home.get(faceOf(a) + faceOf(b))!] = home.get(facelets[a] + facelets[b])!
    middles[home.get(faceOf(b) + faceOf(a))!] = home.get(facelets[b] + facelets[a])!
  }
  return { wings, middles }
}

/** 1 when putting the pieces in order takes an odd number of swaps. */
function swapsOdd(order: ArrayLike<number>): number {
  const seen = new Set<number>()
  let odd = 0
  for (let start = 0; start < order.length; start++) {
    for (let at = start, length = 0; !seen.has(at); at = order[at], length++) {
      seen.add(at)
      if (length > 0) odd ^= 1
    }
  }
  return odd
}

/** Whether the wings need an odd number of single-slice quarter turns. */
export function wingsOdd(facelets: readonly string[], size: BigSize): number {
  return swapsOdd(readPieces(facelets, size).wings)
}

function cornersOdd(facelets: readonly string[], size: BigSize): number {
  const nameOf = (colors: readonly string[]) => [...colors].sort().join('')
  const homes = CORNER_COLORS.map(nameOf)
  return swapsOdd(cornerFacelets(size).map((spot) => homes.indexOf(nameOf(spot.map((i) => facelets[i])))))
}

type Position = {
  wings: Uint8Array
  middles: Uint8Array
  /** Whether the corners need an odd number of swaps. */
  odd: number
  last: Sequence | null
  previous: Position | null
}
type Candidate = { from: Position; sequence: Sequence }

/** Length limit. Random cubes need far fewer turns. */
const MOST_TURNS = 120

/** How many positions of each length the search continues from. More gives shorter solutions, more slowly. */
const KEEP: Record<BigSize, number> = { 4: 60, 5: 30 }

/**
 * Turns that pair up every edge, for a cube with finished centers and an even `wingsOdd`. On a 4x4 the
 * result also never needs two edges swapped, a case no 3x3 can have.
 */
export function pairEdges(facelets: readonly string[], size: BigSize, keep = KEEP[size]): string[] {
  const { partner, bonds, sequences, changes, starts } = initEdges(size)
  const goal = bonds.length / 2

  // Places a and b hold a bond when wants[a] === has[b].
  const wants = ({ wings }: Position) => (size === 4 ? wings.map((p) => partner[p]) : wings)
  const has = ({ wings, middles }: Position) => (size === 4 ? wings : middles)
  const countBonds = (position: Position) => {
    const want = wants(position)
    const have = has(position)
    let count = 0
    for (let i = 0; i < bonds.length; i += 2) if (want[bonds[i]] === have[bonds[i + 1]]) count++
    return count
  }
  const isDone = (position: Position) => {
    if (size === 5) return true
    // Each pair counts as one edge: number the pairs and compare with the corners.
    const edges = bonds.filter((_, i) => i % 2 === 0)
    return swapsOdd(edges.map((p) => edges.indexOf(Math.min(position.wings[p], partner[position.wings[p]])))) === position.odd
  }
  const follow = ({ from, sequence }: Candidate): Position => ({
    wings: Uint8Array.from(sequence.wings, (p) => from.wings[p]),
    middles: Uint8Array.from(sequence.middles, (p) => from.middles[p]),
    odd: from.odd ^ sequence.odd,
    last: sequence,
    previous: from,
  })

  const start: Position = { ...readPieces(facelets, size), odd: cornersOdd(facelets, size), last: null, previous: null }
  // waiting[length][pairs] holds candidates of that length with that many finished pairs.
  const waiting: Candidate[][][] = Array.from({ length: MOST_TURNS + 12 }, () => Array.from({ length: goal + 1 }, () => []))
  const seen = new Set<string>()

  for (let length = 0; length <= MOST_TURNS; length++) {
    const positions: { position: Position; pairs: number }[] = []
    if (length === 0) positions.push({ position: start, pairs: countBonds(start) })
    for (let pairs = goal; pairs >= 0 && positions.length < keep; pairs--) {
      for (const candidate of waiting[length][pairs]) {
        if (positions.length >= keep) break
        const position = follow(candidate)
        const key = String.fromCharCode(...position.wings, ...(size === 5 ? position.middles : []), position.odd)
        if (seen.has(key)) continue
        seen.add(key)
        positions.push({ position, pairs })
      }
    }
    waiting[length] = []

    for (const { position, pairs } of positions) {
      if (pairs !== goal || !isDone(position)) continue
      const chain: string[][] = []
      for (let at: Position | null = position; at?.last; at = at.previous) chain.unshift([...at.last.moves])
      return mergeMoves(chain.flat().map((move) => ({ move, stage: 0 }))).map(({ move }) => move)
    }

    for (const { position, pairs } of positions) {
      const want = wants(position)
      const have = has(position)
      const { last } = position
      for (let i = 0; i < sequences.length; i++) {
        let next = pairs
        const joinedFrom = starts[2 * i + 1]
        const end = starts[2 * i + 2]
        for (let k = starts[2 * i]; k < joinedFrom; k += 2) if (want[changes[k]] === have[changes[k + 1]]) next--
        for (let k = joinedFrom; k < end; k += 2) if (want[changes[k]] === have[changes[k + 1]]) next++
        if (next < pairs && pairs !== goal) continue
        const sequence = sequences[i]
        let cost = length + sequence.moves.length
        if (last && last.lastLayer === sequence.firstLayer) {
          cost -= (last.lastTurns + sequence.firstTurns) % 4 === 0 ? 2 : 1
        }
        const list = waiting[cost][next]
        if (list.length < keep * 2) list.push({ from: position, sequence })
      }
    }
  }
  throw new Error('Edges cannot be paired')
}
