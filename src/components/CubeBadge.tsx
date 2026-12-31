import type { CubeSize } from '../cube/types'

const COLOR = {
  W: 'bg-sticker-w',
  Y: 'bg-sticker-y',
  R: 'bg-sticker-r',
  O: 'bg-sticker-o',
  B: 'bg-sticker-b',
  G: 'bg-sticker-g',
}

const SCRAMBLED: Record<CubeSize, string> = {
  3: 'RWGYOBGRY',
  4: 'RWGOYOBWGBRYWGOR',
  5: 'RWGOBYOBWGGRYBOWGORYBYRGW',
}

/** Sticker gap and roundness that look right at each size. */
const SPACING: Record<CubeSize, { gap: string; sticker: string }> = {
  3: { gap: 'gap-1.5', sticker: 'rounded-[10px]' },
  4: { gap: 'gap-1.5', sticker: 'rounded-lg' },
  5: { gap: 'gap-1', sticker: 'rounded-md' },
}

type CubeBadgeProps = { size?: CubeSize; solved?: boolean; className?: string }

export function CubeBadge({ size = 3, solved = false, className = '' }: CubeBadgeProps) {
  const stickers = solved ? 'G'.repeat(size * size) : SCRAMBLED[size]
  return (
    <div
      aria-hidden="true"
      className={`grid aspect-square rotate-[-4deg] rounded-card border-[2.5px] border-ink bg-cube-body p-1.5 ${SPACING[size].gap} ${className}`}
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {[...stickers].map((color, i) => (
        <span key={i} className={`${SPACING[size].sticker} ${COLOR[color as keyof typeof COLOR]}`} />
      ))}
    </div>
  )
}
