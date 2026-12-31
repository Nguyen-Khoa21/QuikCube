import { TwistyPlayer } from 'cubing/twisty'
import { useEffect, useRef } from 'react'
import type { CubeSize } from '../cube/types'
import { joinMoves } from '../moves'

const PUZZLE = { 3: '3x3x3', 4: '4x4x4', 5: '5x5x5' } as const

type CubePlayerProps = {
  size?: CubeSize
  /** Moves that turn a solved cube into the user's scramble. */
  setupAlg: string
  moves: readonly string[]
  /** Index of the move to animate. */
  step: number
  /** Change this number to replay the current move. */
  replayToken: number
  tempo: number
  label: string
}

export function CubePlayer({ size = 3, setupAlg, moves, step, replayToken, tempo, label }: CubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<TwistyPlayer | null>(null)

  useEffect(() => {
    const player = new TwistyPlayer({
      puzzle: PUZZLE[size],
      visualization: '3D',
      controlPanel: 'none',
      background: 'none',
      hintFacelets: 'floating',
      experimentalDragInput: 'auto',
      experimentalSetupAnchor: 'start',
    })
    player.style.width = '100%'
    player.style.height = '100%'
    hostRef.current?.appendChild(player)
    playerRef.current = player
    return () => {
      player.remove()
      playerRef.current = null
    }
  }, [size])

  useEffect(() => {
    if (playerRef.current) playerRef.current.tempoScale = tempo
  }, [size, tempo])

  useEffect(() => {
    const player = playerRef.current
    if (!player) return
    const current = moves[step] ?? ''
    player.experimentalSetupAlg = joinMoves(setupAlg, ...moves.slice(0, step))
    player.alg = current
    player.jumpToStart()
    if (!current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) player.jumpToEnd()
    else player.play()
  }, [size, setupAlg, moves, step, replayToken])

  return <div ref={hostRef} role="img" aria-label={label} className="aspect-square w-full" />
}
