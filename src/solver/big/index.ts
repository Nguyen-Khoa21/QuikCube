import { cornerFacelets, edgeFacelets, wingFacelets, CORNER_FACELETS, EDGE_FACELETS } from '../../cube/facelets'
import { applyMoves } from '../../cube/geometry'
import { FACES, type Face } from '../../cube/types'
import { solveFacelets } from '../kociemba'
import type { Solution, Stage } from '../protocol'
import { initCenters, solveCenters, type BigSize } from './centers'
import { initEdges, pairEdges, wingsOdd } from './edges'
import { mergeMoves } from './moves'

export type { BigSize }

/**
 * Solves 4x4 and 5x5 cubes by turning them into a 3x3: finish the centers, pair up the edges, and then
 * treat each center and each finished edge as one piece.
 */

const STAGES: readonly Stage['kind'][] = ['centers', 'edges', 'finish']

/** Builds the lookup tables for a size (once). */
export function initBigSolver(size: BigSize): void {
  initCenters(size)
  initEdges(size)
}

/** The 3x3 cube that a cube with finished centers and edges behaves like. */
function asSmallCube(facelets: readonly string[], size: BigSize): string {
  const small = FACES.flatMap((face) => Array<string>(9).fill(face))
  cornerFacelets(size).forEach((spot, i) => spot.forEach((from, k) => (small[CORNER_FACELETS[i][k]] = facelets[from])))
  const faceOf = (sticker: number, n: number) => Math.floor(sticker / (n * n))
  // One wing of each edge speaks for the whole edge.
  const edges = size === 5 ? edgeFacelets(5) : wingFacelets(4)
  for (const [a, b] of EDGE_FACELETS) {
    const edge = edges.find((spot) => spot.every((i) => [faceOf(a, 3), faceOf(b, 3)].includes(faceOf(i, size))))!
    for (const from of edge) small[faceOf(from, size) === faceOf(a, 3) ? a : b] = facelets[from]
  }
  return small.join('')
}

/** How many ways of holding a 4x4 to work out in full. */
const HOLDS_TO_TRY = 3

/** The 24 ways to turn the whole cube, starting with leaving it as it is. */
const WHOLE_TURNS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((tilt) =>
  ['', 'y', 'y2', "y'"].map((spin) => [tilt, spin].filter(Boolean)),
)

type Attempt = { rotation: readonly string[]; facelets: string[]; centers: string[] }

/** The same cube, with face names given as if it should end up solved after turning the whole cube. */
function renamed(facelets: readonly string[], rotation: readonly string[], size: BigSize): string[] {
  const turned = applyMoves(solvedCube(size), rotation, size)
  const nameAt = new Map(FACES.map((face, i) => [turned[i * size * size], face]))
  return facelets.map((f) => nameAt.get(f as Face)!)
}

function solvedCube(size: BigSize): Face[] {
  return FACES.flatMap((face) => Array<Face>(size * size).fill(face))
}

function finishAttempt({ rotation, facelets, centers }: Attempt, size: BigSize): Solution {
  const withCenters = applyMoves(facelets, centers, size)
  const edges = pairEdges(withCenters, size)
  const finish = solveFacelets(asSmallCube(applyMoves(withCenters, edges, size), size))

  const tagged = mergeMoves([centers, edges, finish].flatMap((moves, stage) => moves.map((move) => ({ move, stage }))))
  const moves = tagged.map(({ move }) => move)
  // Never show moves that don't work.
  if (applyMoves(facelets, moves, size).join() !== solvedCube(size).join()) {
    throw new Error('The moves do not solve this cube')
  }
  const stages = STAGES.flatMap((kind, stage): Stage[] => {
    const at = tagged.findIndex((t) => t.stage === stage)
    return at < 0 ? [] : [{ kind, start: at }]
  })
  return { moves, stages, rotation: rotation.join(' ') }
}

/**
 * Solves a checked facelet string. A solved cube gives no moves.
 *
 * A 4x4 has no fixed centers, so any color can end up on top. The solver tries all 24 ways to hold the
 * finished cube and returns the one that takes the fewest turns.
 */
export function solveBig(facelets: string, size: BigSize): Solution {
  const holds = size === 4 ? WHOLE_TURNS : [[]]
  const attempts = holds.map((rotation): Attempt => {
    const named = renamed([...facelets], rotation, size)
    return { rotation, facelets: named, centers: solveCenters(named, size, wingsOdd(named, size)) }
  })
  const solutions = attempts
    .sort((a, b) => a.centers.length - b.centers.length)
    .slice(0, HOLDS_TO_TRY)
    .map((attempt) => finishAttempt(attempt, size))
  return solutions.reduce((best, s) => (s.moves.length < best.moves.length ? s : best))
}
