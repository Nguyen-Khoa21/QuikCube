import { beforeEach, describe, expect, it } from 'vitest'
import { emptyStickers, solvedStickers } from '../cube/state'
import { useSolveStore } from './solve-store'

const store = () => useSolveStore.getState()

describe('solve store', () => {
  beforeEach(() => store().reset())

  it('starts with blank stickers and no solve', () => {
    expect(store().stickers).toEqual(emptyStickers())
    expect(store().moves).toEqual([])
  })

  it('paints stickers but never centers', () => {
    store().paint(0, 'R')
    store().paint(4, 'Y')
    expect(store().stickers[0]).toBe('R')
    expect(store().stickers[4]).toBe('W')
  })

  it('clears painted stickers back to blank', () => {
    store().paint(0, 'R')
    store().clearStickers()
    expect(store().stickers).toEqual(emptyStickers())
  })

  it('steps through moves within bounds and records timing', () => {
    store().startSolve(['R', 'U', "F'"], 1000)
    expect(store()).toMatchObject({ step: 0, startedAt: 1000, finishedAt: null })
    store().back()
    expect(store().step).toBe(0)
    store().next()
    store().next()
    store().next()
    expect(store().step).toBe(2)
    store().finish(6000)
    expect(store().finishedAt).toBe(6000)
  })

  it('clearSolve drops the moves but keeps the stickers', () => {
    store().paint(0, 'R')
    store().startSolve(['R'], 0)
    store().clearSolve()
    expect(store().moves).toEqual([])
    expect(store().stickers[0]).toBe('R')
  })

  it('loads a scan with the stickers to double-check', () => {
    store().startSolve(['R'], 0)
    store().loadScan(solvedStickers(), [0, 9])
    expect(store().stickers).toEqual(solvedStickers())
    expect(store().unsure).toEqual([0, 9])
    expect(store().moves).toEqual([])
  })

  it('painting a sticker takes it off the unsure list', () => {
    store().loadScan(solvedStickers(), [0, 9])
    store().paint(0, 'W')
    expect(store().unsure).toEqual([9])
  })

  it('clearing or loading stickers forgets the unsure list', () => {
    store().loadScan(solvedStickers(), [0])
    store().clearStickers()
    expect(store().unsure).toEqual([])
    store().loadScan(solvedStickers(), [0])
    store().loadStickers(solvedStickers())
    expect(store().unsure).toEqual([])
  })
})
