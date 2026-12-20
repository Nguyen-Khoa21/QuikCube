/** Why the camera can't be used. Each kind has its own message and always offers hand entry. */
export type CameraErrorKind = 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown'

/** Maps a getUserMedia rejection onto something we can explain to the user. */
export function cameraErrorKind(err: unknown): CameraErrorKind {
  const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'notFound'
    case 'NotReadableError':
    case 'AbortError':
      return 'inUse'
    default:
      return 'unknown'
  }
}
