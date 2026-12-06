import { describe, expect, it } from 'vitest'
import { CLASSIC_PACK } from '@content/maps/classic'
import { createContext } from './context'
import { createGame, openingActions } from './setup'
import { applyAction, replay } from './reducer'
import { SHIP_STYLES, shipStyleOf } from './state'

const ctx = createContext(CLASSIC_PACK)
const table = (seed: string, names = ['Ada', 'Bo', 'Cy', 'Di']) =>
  replay(ctx, createGame(ctx, { seed }), openingActions(names))

describe('the look of a house’s ships', () => {
  it('draws a different style for each house while any are left', () => {
    const s = table('stil-1')
    expect(new Set(s.players.map(shipStyleOf)).size).toBe(SHIP_STYLES.length)
  })

  it('does not hand the first seat the same ship at every table', () => {
    const firsts = new Set(
      Array.from({ length: 12 }, (_, i) => shipStyleOf(table(`stil-${i}`).players[0]!)),
    )
    expect(firsts.size).toBeGreaterThan(1)
  })

  it('draws the same ship on every device for the same table', () => {
    expect(table('stil-x').players.map(shipStyleOf)).toEqual(
      table('stil-x').players.map(shipStyleOf),
    )
  })

  it('lets a house repaint its own ships, and nothing else changes', () => {
    const s = table('stil-2')
    const ada = s.players[0]!
    const other = SHIP_STYLES.find((st) => st !== shipStyleOf(ada))!
    const r = applyAction(ctx, s, { type: 'chooseShip', style: other, by: ada.id })
    expect(shipStyleOf(r.state.players[0]!)).toBe(other)
    expect({ ...r.state.players[0]!, schiff: undefined }).toEqual({ ...ada, schiff: undefined })
    expect(r.state.rng).toEqual(s.rng)
  })

  it('refuses a style that does not exist', () => {
    const s = table('stil-3')
    const r = applyAction(ctx, s, { type: 'chooseShip', style: 'uboot' as never, by: s.players[0]!.id })
    expect(r.state).toBe(s)
  })
})
