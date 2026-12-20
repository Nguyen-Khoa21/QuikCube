import { TwistyPlayer } from 'cubing/twisty'
import { useEffect, useRef } from 'react'
import { joinMoves } from '../moves'

type CubePlayerProps = {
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

export function CubePlayer({ setupAlg, moves, step, replayToken, tempo, label }: CubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<TwistyPlayer | null>(null)

  useEffect(() => {
    const player = new TwistyPlayer({
      puzzle: '3x3x3',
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
  }, [])

  useEffect(() => {
    if (playerRef.current) playerRef.current.tempoScale = tempo
  }, [tempo])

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
  }, [setupAlg, moves, step, replayToken])

  return <div ref={hostRef} role="img" aria-label={label} className="aspect-square w-full" />
}
