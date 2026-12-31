import { FACES, type CubeSize, type Face } from './types'

/**
 * Where every sticker sits in space, and what each turn does to it. Stickers are numbered face by face
 * (U R F D L B), row by row, in the same layout as a 3x3 facelet string.
 */

type Vec = readonly [number, number, number]

/** x points right, y points up, z points at the viewer. */
const NORMALS: Record<Face, Vec> = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
}

/** The little cube (0 to n-1 on each axis) that carries the sticker at row r, column c of a face. */
function cubieAt(face: Face, r: number, c: number, n: number): Vec {
  const last = n - 1
  switch (face) {
    case 'U': return [c, last, r]
    case 'R': return [last, last - r, last - c]
    case 'F': return [c, last - r, last]
    case 'D': return [c, 0, last - r]
    case 'L': return [0, last - r, c]
    case 'B': return [last - c, last - r, 0]
  }
}

/** A quarter turn clockwise, seen from the face. */
function rotate(face: Face, [x, y, z]: Vec): Vec {
  switch (face) {
    case 'R': return [x, z, -y]
    case 'L': return [x, -z, y]
    case 'U': return [-z, y, x]
    case 'D': return [z, y, -x]
    case 'F': return [y, -x, z]
    case 'B': return [-y, x, z]
  }
}

/** Whole-cube turns follow one face: x follows R, y follows U, z follows F. */
const WHOLE_CUBE: Record<string, Face> = { x: 'R', y: 'U', z: 'F' }
const MOVE_PARTS = /^(?:([URFDLB])(w?)|([xyz]))(2|')?$/

const cache = new Map<string, readonly number[]>()

/** For each sticker position, the position its sticker comes from when `move` is made. */
export function movePermutation(move: string, n: CubeSize): readonly number[] {
  const key = `${n}${move}`
  const known = cache.get(key)
  if (known) return known
  const parts = MOVE_PARTS.exec(move)
  if (!parts) throw new Error(`Unknown move: ${move}`)
  const face = (parts[1] as Face | undefined) ?? WHOLE_CUBE[parts[3]]
  const depth = parts[3] ? n : parts[2] ? 2 : 1
  const quarterTurns = parts[4] === '2' ? 2 : parts[4] === "'" ? 3 : 1

  const normal = NORMALS[face]
  // Centering the cube on 0 keeps rotations simple. Doubling keeps the numbers whole for even sizes.
  const stickers = FACES.flatMap((f) =>
    Array.from({ length: n * n }, (_, i) => ({
      at: cubieAt(f, Math.floor(i / n), i % n, n).map((v) => 2 * v - (n - 1)) as unknown as Vec,
      facing: NORMALS[f],
    })),
  )
  const keyOf = (at: Vec, facing: Vec) => [...at, ...facing].map((v) => v + 0).join()
  const indexOf = new Map(stickers.map((s, i) => [keyOf(s.at, s.facing), i]))

  const source = stickers.map((_, i) => i)
  stickers.forEach(({ at, facing }, from) => {
    const height = at[0] * normal[0] + at[1] * normal[1] + at[2] * normal[2]
    if (height <= n - 1 - 2 * depth) return
    let a = at
    let f = facing
    for (let t = 0; t < quarterTurns; t++) {
      a = rotate(face, a)
      f = rotate(face, f)
    }
    source[indexOf.get(keyOf(a, f))!] = from
  })
  cache.set(key, source)
  return source
}

/** Makes moves on any list of per-sticker values. */
export function applyMoves<T>(values: readonly T[], moves: readonly string[], n: CubeSize): T[] {
  let out = [...values]
  for (const move of moves) out = movePermutation(move, n).map((from) => out[from])
  return out
}
