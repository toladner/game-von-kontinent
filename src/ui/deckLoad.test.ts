import { describe, expect, it } from 'vitest'
import { deckLoad, heapSeed, MAX_DECK_LOAD, shuffled } from './deckLoad'

describe('the deck load', () => {
  it('draws up to twelve crates, and no more however full the hold', () => {
    expect(MAX_DECK_LOAD).toBe(12)
    expect(deckLoad(12, 'v1')).toHaveLength(12)
    expect(deckLoad(30, 'v1')).toHaveLength(12)
    expect(deckLoad(0, 'v1')).toHaveLength(0)
  })

  it('stacks the same heap on every frame', () => {
    expect(deckLoad(7, 'v1')).toEqual(deckLoad(7, 'v1'))
  })

  it('restacks when the load changes, and only then', () => {
    const aboard = [{ uid: 'a' }, { uid: 'b' }, { uid: 'c' }, { uid: 'd' }, { uid: 'e' }]
    const before = heapSeed('v1', aboard)
    // The same lots, asked again on the next tick: nothing moves.
    expect(heapSeed('v1', aboard.map((c) => ({ ...c })))).toBe(before)
    // A lot bought, or one soaked by the weather: the hands restack.
    expect(heapSeed('v1', [...aboard, { uid: 'f' }])).not.toBe(before)
    expect(heapSeed('v1', [{ uid: 'a', damaged: true }, ...aboard.slice(1)])).not.toBe(before)
  })

  it('shuffles steadily: the same seed, the same order, nothing lost', () => {
    const lots = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
    expect(shuffled(lots, 's1')).toEqual(shuffled(lots, 's1'))
    expect([...shuffled(lots, 's1')].sort()).toEqual(lots)
    expect(shuffled(lots, 's1')).not.toEqual(shuffled(lots, 's2'))
  })

  it('stacks each ship its own way', () => {
    expect(deckLoad(9, 'v1')).not.toEqual(deckLoad(9, 'v2'))
  })

  it('grows upwards, a narrower tier on a wider one', () => {
    const heap = deckLoad(12, 'v3')
    const top = (from: number, to: number) => Math.min(...heap.slice(from, to).map((c) => c.y))
    expect(top(5, 9)).toBeLessThan(top(0, 5))
    expect(top(9, 12)).toBeLessThan(top(5, 9))
  })
})
