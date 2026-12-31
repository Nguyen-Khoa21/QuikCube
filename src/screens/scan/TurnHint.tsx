import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { CubeSize, Face } from '../../cube/types'
import { CubePlayer } from '../../player/CubePlayer'
import { SPEED_TEMPO, useSettings } from '../../store/settings-store'
import { SCAN_ORDER, SCAN_TURNS } from './scan-order'

/** A 3D cube that shows how to turn the whole cube so `face` points at the camera. */
export function TurnHint({ face, size }: { face: Face; size: CubeSize }) {
  const { t } = useTranslation()
  const tempo = SPEED_TEMPO[useSettings((s) => s.speed)]
  const index = SCAN_ORDER.indexOf(face)
  const setupAlg = useMemo(() => SCAN_TURNS.slice(0, index).filter(Boolean).join(' '), [index])
  const moves = useMemo(() => [SCAN_TURNS[index]].filter(Boolean), [index])
  return (
    <div className="mx-auto w-full max-w-[10rem]">
      <CubePlayer size={size} setupAlg={setupAlg} moves={moves} step={0} replayToken={index} tempo={tempo} label={t('scan.turnLabel')} />
    </div>
  )
}
