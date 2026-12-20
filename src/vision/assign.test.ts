import { describe, expect, it } from 'vitest'
import { rng } from '../test/vision-fakes'
import { minCostAssignment } from './assign'

function total(cost: number[][], assignment: number[]): number {
  return assignment.reduce((sum, col, row) => sum + cost[row][col], 0)
}

function bruteForceMin(cost: number[][]): number {
  const n = cost.length
  let best = Infinity
  const permute = (row: number, used: boolean[], sum: number) => {
    if (row === n) {
      best = Math.min(best, sum)
      return
    }
    for (let col = 0; col < n; col++) {
      if (used[col]) continue
      used[col] = true
      permute(row + 1, used, sum + cost[row][col])
      used[col] = false
    }
  }
  permute(0, Array(n).fill(false), 0)
  return best
}

describe('minCostAssignment', () => {
  it('solves a small known case', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2],
    ]
    expect(minCostAssignment(cost)).toEqual([1, 0, 2])
  })

  it('uses every column exactly once', () => {
    const random = rng(7)
    const cost = Array.from({ length: 48 }, () => Array.from({ length: 48 }, () => random() * 100))
    const result = minCostAssignment(cost)
    expect(new Set(result).size).toBe(48)
    expect(result.every((c) => c >= 0 && c < 48)).toBe(true)
  })

  it('matches brute force on 200 random 6×6 matrices', () => {
    const random = rng(42)
    for (let k = 0; k < 200; k++) {
      const cost = Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => Math.round(random() * 50)))
      expect(total(cost, minCostAssignment(cost))).toBe(bruteForceMin(cost))
    }
  })

  it('rejects a non-square matrix', () => {
    expect(() => minCostAssignment([[1, 2]])).toThrow('square')
  })

  it('throws on a matrix with a NaN row', { timeout: 3000 }, () => {
    const cost = [
      [NaN, NaN],
      [2, 3],
    ]
    expect(() => minCostAssignment(cost)).toThrow('Cost matrix must be finite')
  })
})
