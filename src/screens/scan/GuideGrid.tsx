import { ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { GRID_SHARE } from '../../camera/camera'
import { STICKER_HEX } from '../../cube/colors'
import { isCenter } from '../../cube/state'
import { DEFAULT_CENTERS, type Color, type CubeSize, type Face } from '../../cube/types'
import type { CellSample } from '../../vision/sample'
import { SCAN_TOP } from './scan-order'

type GuideGridProps = {
  size: CubeSize
  /** Live colors in display order (already flipped for a mirrored preview), or null before the first frame. */
  cells: readonly CellSample[] | null
  /** The cube is steady and about to be captured. */
  steady: boolean
  /** The face to show the camera now, or null once all are done. */
  face: Face | null
}

/**
 * A 3×3, 4×4 or 5×5 grid over the camera view, the same 60% square that gets sampled, with a live dot per cell.
 * Labels above and below say which center goes on top and which one goes in the ringed middle square.
 * A 4×4 has neither, because its middle has no fixed color.
 * Hidden from screen readers: the written hint next to the video says the same thing.
 */
export function GuideGrid({ size, cells, steady, face }: GuideGridProps) {
  const { t } = useTranslation()
  const hasCenter = size % 2 === 1
  const target = hasCenter && face && DEFAULT_CENTERS[face]
  const top = hasCenter && face && DEFAULT_CENTERS[SCAN_TOP[face]]
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {top && (
        <div className="absolute inset-x-0 top-0 flex h-[20%] items-center justify-center px-2">
          <VideoLabel color={top}>
            <ArrowUp size={18} strokeWidth={3} />
            {t('scan.targetTop', { color: t(`colors.${top}`) })}
          </VideoLabel>
        </div>
      )}
      {target && (
        <div className="absolute inset-x-0 bottom-0 flex h-[20%] items-center justify-center px-2">
          <VideoLabel color={target}>{t('scan.targetCenter', { color: t(`colors.${target}`) })}</VideoLabel>
        </div>
      )}
      <div
        className={`grid aspect-square rounded-[10px] border-[3px] transition-colors duration-200 drop-shadow-[0_0_3px_rgba(0,0,0,0.6)] ${
          steady ? 'border-accent' : 'border-on-video'
        }`}
        style={{
          width: `${GRID_SHARE * 100}%`,
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: size * size }, (_, i) => (
          <div key={i} className="relative flex items-center justify-center border border-on-video/70">
            {isCenter(i, size) && target && (
              <span
                data-testid="target-center"
                className={`absolute rounded-full outline-2 outline-on-video ${size === 3 ? 'inset-[12%] border-[6px]' : 'inset-[8%] border-[5px]'}`}
                style={{ borderColor: STICKER_HEX[target] }}
              />
            )}
            {cells && (
              <span
                className={`rounded-full border-2 border-on-video ${size === 3 ? 'h-4 w-4' : 'h-3 w-3'}`}
                style={{ backgroundColor: `rgb(${cells[i].rgb.join(' ')})` }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/** A short label with a color swatch, readable over any video. */
function VideoLabel({ color, children }: { color: Color; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 rounded-full bg-cube-body/85 px-3 py-1 text-center text-sm leading-tight font-bold text-on-video sm:text-base">
      <span className="h-5 w-5 shrink-0 rounded-sm border-2 border-on-video" style={{ backgroundColor: STICKER_HEX[color] }} />
      {children}
    </span>
  )
}
