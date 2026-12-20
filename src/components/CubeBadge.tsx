const SCRAMBLED = [
  'bg-sticker-r', 'bg-sticker-w', 'bg-sticker-g',
  'bg-sticker-y', 'bg-sticker-o', 'bg-sticker-b',
  'bg-sticker-g', 'bg-sticker-r', 'bg-sticker-y',
]
const SOLVED = Array(9).fill('bg-sticker-g')

export function CubeBadge({ solved = false, className = '' }: { solved?: boolean; className?: string }) {
  const stickers = solved ? SOLVED : SCRAMBLED
  return (
    <div
      aria-hidden="true"
      className={`grid aspect-square rotate-[-4deg] grid-cols-3 gap-1.5 rounded-card border-[2.5px] border-ink bg-cube-body p-1.5 ${className}`}
    >
      {stickers.map((cls, i) => (
        <span key={i} className={`rounded-[10px] ${cls}`} />
      ))}
    </div>
  )
}
