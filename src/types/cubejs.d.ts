declare module 'cubejs' {
  export default class Cube {
    constructor()
    static fromString(facelets: string): Cube
    static random(): Cube
    static initSolver(): void
    static inverse(alg: string): string
    static scramble(): string
    asString(): string
    isSolved(): boolean
    move(alg: string): Cube
    solve(maxDepth?: number): string
  }
}
