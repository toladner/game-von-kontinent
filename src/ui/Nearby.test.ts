import { describe, expect, it } from 'vitest'
import { packById } from '@content/packs'
import { createContext } from '@engine/context'
import type { VehicleInstance } from '@engine/state'
import { NEARBY_KM, portsNear, vesselAt } from './Nearby'

const ctx = createContext(packById('welt'))
const port = (id: string) => ctx.portsById.get(id)!

describe('Nearby', () => {
  it('names the harbours round about, nearest first, and not the one asked about', () => {
    const [first] = [...ctx.portsById.keys()]
    const near = portsNear(ctx, port(first!), first!)
    expect(near).not.toContain(first)
    expect(near.length).toBeLessThanOrEqual(3)
  })

  it('puts a ship halfway along her leg between its two marks', () => {
    const [a, lanes] = [...ctx.graph.neighbours.entries()].find(([, n]) => n.length > 0)!
    const b = lanes[0]!
    const from = ctx.graph.nodesById.get(a)!
    const to = ctx.graph.nodesById.get(b)!
    const ship = {
      nodeId: a,
      voyage: { route: [b], legStartedAt: 0, legArrivesAt: 100 },
    } as unknown as VehicleInstance
    const mid = vesselAt(ctx, ship, 50)!
    expect(mid.lat).toBeCloseTo((from.lat + to.lat) / 2)
    expect(vesselAt(ctx, ship, 0)).toMatchObject({ lat: from.lat })
  })

  it('finds the harbour a ship is passing, the case the chips are for', () => {
    // Somewhere just off a harbour, as a ship drawn over it would be.
    const [id] = [...ctx.portsById.keys()]
    const off = { lat: port(id!).lat + 0.5, lon: port(id!).lon }
    expect(portsNear(ctx, off)[0]).toBe(id)
    expect(NEARBY_KM).toBeGreaterThan(100)
  })
})
