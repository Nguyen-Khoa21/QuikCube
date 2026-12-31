import { STICKER_HEX } from '../../cube/colors'
import { faceBase } from '../../cube/state'
import { FACES, type Face, type Sticker } from '../../cube/types'
import { stickersSize } from '../../store/solve-store'

/** Where each face sits on the unfolded net, in face-sized units (column, row). */
const NET_POSITION: Record<Face, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] }

const NONE: ReadonlySet<number> = new Set()

type CubeNetProps = {
  stickers: readonly Sticker[]
  highlighted: ReadonlySet<number>
  /** Stickers the scanner wasn't sure about. */
  unsure?: ReadonlySet<number>
}

export function CubeNet({ stickers, highlighted, unsure = NONE }: CubeNetProps) {
  const size = stickersSize(stickers)
  return (
    <div
      aria-hidden="true"
      className={`grid w-full gap-[2px] ${size === 3 ? 'max-w-[16rem]' : 'max-w-[20rem]'}`}
      style={{ gridTemplateColumns: `repeat(${4 * size}, minmax(0, 1fr))` }}
    >
      {FACES.flatMap((face) =>
        Array.from({ length: size * size }, (_, k) => {
          const [col, row] = NET_POSITION[face]
          const index = faceBase(face, size) + k
          const color = stickers[index]
          return (
            <span
              key={index}
              className={`aspect-square ${size === 3 ? 'rounded-[3px]' : 'rounded-[2px]'} ${color ? 'inset-ring inset-ring-ink/30' : 'border border-dashed border-ink-muted'} ${
                highlighted.has(index)
                  ? 'outline-2 outline-offset-1 outline-danger'
                  : unsure.has(index)
                    ? 'outline-2 outline-offset-1 outline-ink'
                    : ''
              }`}
              style={{
                gridColumn: col * size + (k % size) + 1,
                gridRow: row * size + Math.floor(k / size) + 1,
                backgroundColor: color ? STICKER_HEX[color] : undefined,
              }}
            />
          )
        }),
      )}
    </div>
  )
}
