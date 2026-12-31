/**
 * Hungarian algorithm: for a square cost matrix, picks one column per row so that
 * every column is used once and the total cost is as small as possible.
 * Returns `result[row] = column`. O(n³); n is 48 to 144 for a cube scan.
 */
export function minCostAssignment(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length
  if (cost.some((row) => row.length !== n)) throw new Error('Cost matrix must be square')
  const u = new Array<number>(n + 1).fill(0)
  const v = new Array<number>(n + 1).fill(0)
  const match = new Array<number>(n + 1).fill(0)
  const way = new Array<number>(n + 1).fill(0)

  for (let row = 1; row <= n; row++) {
    match[0] = row
    let col0 = 0
    const minv = new Array<number>(n + 1).fill(Infinity)
    const used = new Array<boolean>(n + 1).fill(false)
    do {
      used[col0] = true
      const row0 = match[col0]
      let delta = Infinity
      let col1 = 0
      for (let col = 1; col <= n; col++) {
        if (used[col]) continue
        const reduced = cost[row0 - 1][col - 1] - u[row0] - v[col]
        if (reduced < minv[col]) {
          minv[col] = reduced
          way[col] = col0
        }
        if (minv[col] < delta) {
          delta = minv[col]
          col1 = col
        }
      }
      if (!Number.isFinite(delta)) throw new Error('Cost matrix must be finite')
      for (let col = 0; col <= n; col++) {
        if (used[col]) {
          u[match[col]] += delta
          v[col] -= delta
        } else {
          minv[col] -= delta
        }
      }
      col0 = col1
    } while (match[col0] !== 0)
    do {
      const col1 = way[col0]
      match[col0] = match[col1]
      col0 = col1
    } while (col0 !== 0)
  }

  const result = new Array<number>(n).fill(-1)
  for (let col = 1; col <= n; col++) result[match[col] - 1] = col - 1
  return result
}
