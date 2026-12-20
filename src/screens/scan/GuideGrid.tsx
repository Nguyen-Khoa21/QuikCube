import { GRID_SHARE } from '../../camera/camera'
import type { CellSample } from '../../vision/sample'

type GuideGridProps = {
  /** Live colors in display order (already flipped for a mirrored preview), or null before the first frame. */
  cells: readonly CellSample[] | null
  /** The cube is steady and about to be captured. */
  steady: boolean
}

/** A 3×3 grid over the camera view, the same 60% square that gets sampled, with a live dot per cell. */
export function GuideGrid({ cells, steady }: GuideGridProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div
        className={`grid aspect-square grid-cols-3 grid-rows-3 rounded-[10px] border-[3px] transition-colors duration-200 drop-shadow-[0_0_3px_rgba(0,0,0,0.6)] ${
          steady ? 'border-accent' : 'border-on-video'
        }`}
        style={{ width: `${GRID_SHARE * 100}%` }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex items-center justify-center border border-on-video/70">
            {cells && (
              <span
                className="h-4 w-4 rounded-full border-2 border-on-video"
                style={{ backgroundColor: `rgb(${cells[i].rgb.join(' ')})` }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
