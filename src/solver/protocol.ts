export type SolveRequest = { id: number; facelets: string }

export type SolveResponse =
  | { id: number; ok: true; moves: string[] }
  | { id: number; ok: false; error: string }
