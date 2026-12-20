import { STICKER_HEX } from '../../cube/colors'
import { FACE_BASE, FACES, type Face, type Sticker } from '../../cube/types'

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
                highlighted.has(index)
                  ? 'outline-2 outline-offset-1 outline-danger'
                  : unsure.has(index)
                    ? 'outline-2 outline-offset-1 outline-accent'
                    : ''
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
