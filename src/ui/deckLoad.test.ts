import { describe, expect, it } from 'vitest'
import { deckLoad, MAX_DECK_LOAD } from './deckLoad'

describe('the deck load', () => {
  it('draws up to twelve crates, and no more however full the hold', () => {
    expect(MAX_DECK_LOAD).toBe(12)
    expect(deckLoad(12, 'v1')).toHaveLength(12)
    expect(deckLoad(30, 'v1')).toHaveLength(12)
    expect(deckLoad(0, 'v1')).toHaveLength(0)
  })

  it('stacks the same heap on every frame, and keeps it as crates are added', () => {
    expect(deckLoad(7, 'v1')).toEqual(deckLoad(7, 'v1'))
    // A crate bought does not reshuffle the ones already aboard.
    expect(deckLoad(8, 'v1').slice(0, 5)).toEqual(deckLoad(5, 'v1'))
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
