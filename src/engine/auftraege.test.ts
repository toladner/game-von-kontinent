import { describe, expect, it } from 'vitest'
import { packById } from '@content/packs'
import { createContext } from './context'
import { createGame } from './setup'
import { applyAction, replay } from './reducer'
import { exportsAt } from './market'
import { voyageEndsAt } from './selectors'
import { REGELSTAND } from './regeln'
import {
  flagship,
  type CargoItem,
  type Frachtauftrag,
  type GameState,
  type PlayerState,
  type VehicleInstance,
} from './state'
import type { GameAction, GameEvent } from './actions'
import {
  auftragOnArrival,
  claimedLots,
  DAMAGED_PREMIUM_RATE,
  DEADLINE_FACTOR,
  OFFER_CHANCE,
  openBoard,
  PENALTY_RATE,
  PREMIUM_PER_PIP,
  takenAuftraege,
} from './auftraege'

const ctx = createContext(packById('welt'))
const T = 1_800_000_000_000

function table(seed: string, auftraege = true, regeln?: number): GameState {
  return replay(
    ctx,
    createGame(ctx, {
      seed,
      ...(regeln ? { regeln } : {}),
      travel: 'echtzeit',
      minutesPerPip: 1,
      durationHours: 400,
      angebot: 'zufaellig',
      ...(auftraege ? { auftraege: true } : {}),
    }),
    [
      { type: 'tick', at: T },
      { type: 'join', playerId: 'a', name: 'Ada' },
      { type: 'join', playerId: 'b', name: 'Bo' },
      { type: 'start' },
    ],
  )
}

const act = (s: GameState, action: GameAction) => applyAction(ctx, s, action)
const ada = (s: GameState) => s.players.find((p) => p.id === 'a')!
/** The order Ada holds that is due soonest. */
const inHand = (s: GameState) => takenAuftraege(ada(s))[0]

/** Ada's ship, changed as a test needs it. */
function withShip(s: GameState, patch: Partial<VehicleInstance>): GameState {
  return {
    ...s,
    players: s.players.map((p) =>
      p.id === 'a'
        ? { ...p, fleet: p.fleet.map((v) => (v.id === flagship(p).id ? { ...v, ...patch } : v)) }
        : p,
    ),
  }
}

function withOrder(s: GameState, auftrag: Frachtauftrag | null): GameState {
  return { ...s, players: s.players.map((p) => (p.id === 'a' ? { ...p, auftrag } : p)) }
}

/** What the Konventionalstrafe came to, from the charge in the events. */
const strafe = (events: readonly GameEvent[]) =>
  events.reduce((sum, e) => sum + (e.type === 'paid' && e.reason === 'vertragsstrafe' ? e.amount : 0), 0)

/** Sail Ada to a harbour and tie up there, returning everything that happened. */
function sailTo(s: GameState, to: string): { state: GameState; events: GameEvent[] } {
  const set = act(s, { type: 'setCourse', to, by: 'a' })
  const at = voyageEndsAt(ctx, set.state, flagship(ada(set.state)))!
  const arrived = act(set.state, { type: 'tick', at: at + 1 })
  return { state: arrived.state, events: [...set.events, ...arrived.events] }
}

/** The first order the quay offers Ada, from any harbour she happens to be in. */
function anOffer(seed: string, regeln?: number): GameState {
  let s = withShip(table(seed, true, regeln), { portCalls: 5 })
  for (const port of [...ctx.portsById.keys()]) {
    const offer = auftragOnArrival(ctx, s, ada(s), port)
    if (offer) return withShip(withOrder(s, offer), { nodeId: port })
  }
  throw new Error('no harbour offered anything')
}

describe('Frachtaufträge: the offer', () => {
  it('never comes to a table that did not ask for them', () => {
    // Every table opened before orders existed folds exactly as it did.
    let s = table('ohne', false)
    const home = flagship(ada(s)).nodeId
    const ports = [...ctx.portsById.keys()].filter((p) => p !== home).slice(0, 12)
    for (const port of ports) {
      const { state, events } = sailTo(s, port)
      expect(events.some((e) => e.type === 'auftragAngeboten')).toBe(false)
      expect(ada(state).auftrag).toBeUndefined()
      s = state
    }
  })

  it('comes on about one port call in four', () => {
    // Asked for: often enough to matter, never on every call.
    let offers = 0
    let calls = 0
    for (let n = 0; n < 40; n++) {
      const s = withShip(table(`haeufig-${n}`), { portCalls: 5 })
      for (const port of [...ctx.portsById.keys()].slice(0, 20)) {
        calls++
        if (auftragOnArrival(ctx, s, ada(s), port)) offers++
      }
    }
    expect(offers / calls).toBeGreaterThan(OFFER_CHANCE * 0.6)
    expect(offers / calls).toBeLessThan(OFFER_CHANCE * 1.2)
  })

  it('is never made on the first call after home', () => {
    const s = withShip(table('erst'), { portCalls: 2 })
    for (const port of ctx.portsById.keys()) expect(auftragOnArrival(ctx, s, ada(s), port)).toBeNull()
  })

  it('names a good loaded here, for a far harbour that does not ship it', () => {
    const s = anOffer('weit')
    const offer = ada(s).auftrag!
    expect(exportsAt(ctx, s, offer.from)).toContain(offer.goodId)
    expect(exportsAt(ctx, s, offer.to)).not.toContain(offer.goodId)
    expect(offer.to).not.toBe(offer.from)
    expect(offer.deadline).toBe(s.now + DEADLINE_FACTOR * offer.sailingMs)
    // About 25.000 for every pip of the ordinary voyage.
    const pips = offer.sailingMs / (s.config.realtime.minutesPerPip * 60_000)
    expect(Math.abs(offer.premium - PREMIUM_PER_PIP * pips)).toBeLessThanOrEqual(5_000)
  })

  it('is the same offer on every device that folds the same game', () => {
    const s = withShip(table('gleich'), { portCalls: 7 })
    for (const port of [...ctx.portsById.keys()].slice(0, 30)) {
      expect(auftragOnArrival(ctx, s, ada(s), port)).toEqual(auftragOnArrival(ctx, s, ada(s), port))
    }
  })

  it('is announced as the ship ties up, and only then', () => {
    let s = table('ankunft')
    const home = flagship(ada(s)).nodeId
    const ports = [...ctx.portsById.keys()].filter((p) => p !== home)
    let announced = 0
    for (const port of ports.slice(0, 30)) {
      const { state, events } = sailTo(s, port)
      const said = events.filter((e) => e.type === 'auftragAngeboten')
      announced += said.length
      if (said.length) expect(ada(state).auftrag?.status).toBe('angeboten')
      // Turned down or not, the next harbour starts afresh.
      s = ada(state).auftrag ? act(state, { type: 'declineAuftrag', by: 'a' }).state : state
    }
    expect(announced).toBeGreaterThan(0)
  })
})

describe('Frachtaufträge: taking one up', () => {
  it('loads the shipper’s lot free, outside the two a harbour sells', () => {
    const s = anOffer('laden')
    const before = ada(s)
    const offer = before.auftrag!
    const after = act(s, { type: 'acceptAuftrag', by: 'a' })
    const now = ada(after.state)

    expect(now.auftrag).toBeNull()
    expect(inHand(after.state)).toMatchObject({ id: offer.id, status: 'angenommen' })
    expect(now.cash).toBe(before.cash)
    expect(flagship(now).cargo.find((c) => c.auftrag === offer.id)?.goodId).toBe(offer.goodId)
    expect(flagship(now).cargo.filter((c) => c.goodId === offer.goodId)).toHaveLength(
      flagship(before).cargo.filter((c) => c.goodId === offer.goodId).length + 1,
    )
    expect(flagship(now).purchasesThisVisit).toEqual(flagship(before).purchasesThisVisit)
    expect(after.events.some((e) => e.type === 'auftragAngenommen')).toBe(true)
  })

  it('can be turned down, and then is gone', () => {
    const s = act(anOffer('nein'), { type: 'declineAuftrag', by: 'a' }).state
    expect(ada(s).auftrag).toBeNull()
    expect(act(s, { type: 'acceptAuftrag', by: 'a' }).events[0]?.type).toBe('rejected')
  })

  it('lets the free lot be sold like any other', () => {
    // Asked for: sell it if you like, and buy another to deliver.
    const s = act(anOffer('verkauf'), { type: 'acceptAuftrag', by: 'a' }).state
    const his = flagship(ada(s)).cargo.find((c) => c.auftrag)!
    const sold = act(s, { type: 'sell', uid: his.uid, by: 'a' })
    expect(sold.events.some((e) => e.type === 'sold')).toBe(true)
  })

  it('charges the penalty for giving one up, and the lot goes back', () => {
    // Giving up is not keeping it: otherwise every order about to run out
    // would be given up a minute before.
    const s = act(anOffer('aufgeben'), { type: 'acceptAuftrag', by: 'a' }).state
    const offer = inHand(s)!
    const given = act(s, { type: 'declineAuftrag', by: 'a' })
    const penalty = Math.round((offer.premium * PENALTY_RATE) / 1000) * 1000
    expect(inHand(given.state)).toBeUndefined()
    expect(ada(given.state).cash).toBe(ada(s).cash - penalty)
    expect(flagship(ada(given.state)).cargo.some((c) => c.auftrag)).toBe(false)
    const said = given.events.find((e) => e.type === 'auftragVerfallen')
    expect(said?.type === 'auftragVerfallen' && said.aufgegeben).toBe(true)
  })

  it('lapses as an offer the moment the ship sails without it', () => {
    const s = anOffer('ablegen')
    const elsewhere = [...ctx.portsById.keys()].find((p) => p !== ada(s).auftrag!.from)!
    const set = act(s, { type: 'setCourse', to: elsewhere, by: 'a' }).state
    const away = act(set, { type: 'tick', at: flagship(ada(set)).voyage!.departsAt + 1 }).state
    expect(ada(away).auftrag).toBeNull()
  })
})

describe('Frachtaufträge: the hand-over', () => {
  /** Ada lying at the order's destination with the lot aboard. */
  function atDestination(seed: string, regeln?: number): GameState {
    const s = act(anOffer(seed, regeln), { type: 'acceptAuftrag', by: 'a' }).state
    return withShip(s, { nodeId: inHand(s)!.to, voyage: null })
  }

  it('pays the market price for the lot and the premium on top', () => {
    const s = atDestination('abliefern')
    const offer = inHand(s)!
    const done = act(s, { type: 'deliverAuftrag', by: 'a' })
    const paid = done.events.find((e) => e.type === 'auftragErfuellt')
    expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(offer.premium)
    expect(paid?.type === 'auftragErfuellt' && paid.damaged).toBe(false)
    const price = paid?.type === 'auftragErfuellt' ? paid.price : 0
    expect(ada(done.state).cash).toBe(ada(s).cash + price + offer.premium)
    expect(inHand(done.state)).toBeUndefined()
  })

  it('cuts the premium for a lot the weather got at', () => {
    const s = atDestination('nass')
    const offer = inHand(s)!
    const ship = flagship(ada(s))
    const wet = withShip(s, {
      cargo: ship.cargo.map((c) => (c.goodId === offer.goodId ? { ...c, damaged: true } : c)),
    })
    const done = act(wet, { type: 'deliverAuftrag', by: 'a' })
    const paid = done.events.find((e) => e.type === 'auftragErfuellt')
    expect(paid?.type === 'auftragErfuellt' && paid.damaged).toBe(true)
    expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(
      Math.round((offer.premium * DAMAGED_PREMIUM_RATE) / 1000) * 1000,
    )
  })

  it('takes a lot bought elsewhere when the first went over the side', () => {
    // Asked for in so many words: lose it, buy it again somewhere, deliver.
    const s = atDestination('ersatz')
    const offer = inHand(s)!
    const ship = flagship(ada(s))
    const lost = withShip(s, { cargo: ship.cargo.filter((c) => c.goodId !== offer.goodId) })
    expect(act(lost, { type: 'deliverAuftrag', by: 'a' }).events[0]?.type).toBe('rejected')

    const replaced = withShip(lost, {
      cargo: [
        ...flagship(ada(lost)).cargo,
        { uid: 'ersatz', goodId: offer.goodId, pricePaid: 1, boughtAt: 'irgendwo', boughtRound: 1 },
      ],
    })
    const done = act(replaced, { type: 'deliverAuftrag', by: 'a' })
    const paid = done.events.find((e) => e.type === 'auftragErfuellt')
    // A lot of the house's own is sold to the consignee besides.
    expect(paid?.type === 'auftragErfuellt' && paid.price).toBeGreaterThan(0)
    expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(offer.premium)
  })

  it('is refused anywhere but the destination', () => {
    const s = act(anOffer('falsch'), { type: 'acceptAuftrag', by: 'a' }).state
    expect(act(s, { type: 'deliverAuftrag', by: 'a' }).events[0]?.type).toBe('rejected')
  })

  it('lapses when the hour passes, at the price of the penalty', () => {
    const s = act(anOffer('spaet'), { type: 'acceptAuftrag', by: 'a' }).state
    const offer = inHand(s)!
    const late = act(s, { type: 'tick', at: offer.deadline + 1 })
    const penalty = Math.round((offer.premium * PENALTY_RATE) / 1000) * 1000
    expect(inHand(late.state)).toBeUndefined()
    // Measured on the charge itself: the hours ticked through turn market
    // cards too, and those move the cash on their own.
    expect(strafe(late.events)).toBe(penalty)
    expect(flagship(ada(late.state)).cargo.some((c) => c.auftrag)).toBe(false)
    const said = late.events.find((e) => e.type === 'auftragVerfallen')
    expect(said?.type === 'auftragVerfallen' && said.aufgegeben).toBe(false)
  })

  it('charges for the shipper’s lot as well, when it is no longer there', () => {
    const s = act(anOffer('weg'), { type: 'acceptAuftrag', by: 'a' }).state
    const offer = inHand(s)!
    const ship = flagship(ada(s))
    const lost = withShip(s, { cargo: ship.cargo.filter((c) => !c.auftrag) })
    const late = act(lost, { type: 'tick', at: offer.deadline + 1 })
    const penalty =
      Math.round((offer.premium * PENALTY_RATE) / 1000) * 1000 +
      ctx.goodsById.get(offer.goodId)!.buy
    expect(strafe(late.events)).toBe(penalty)
  })

  it('never offers an order the season cannot last', () => {
    const s = withShip(table('saisonende'), { portCalls: 5 })
    const closing = { ...s, endsAt: s.now + 60_000 }
    for (const port of ctx.portsById.keys()) {
      expect(auftragOnArrival(ctx, closing, ada(closing), port)).toBeNull()
    }
  })

  it('waits for the merchant once the ship has made port in time, before edition 8', () => {
    const s = atDestination('rechtzeitig', 7)
    const offer = inHand(s)!
    const later = act(s, { type: 'tick', at: offer.deadline + 60_000 }).state
    expect(inHand(later)?.status).toBe('angenommen')
    const done = act(later, { type: 'deliverAuftrag', by: 'a' })
    expect(done.events.some((e) => e.type === 'auftragErfuellt')).toBe(true)
  })

  describe('edition 8: the consignee comes down to the quay', () => {
    it('takes the lot at the deadline from a ship lying there, and leaves a receipt', () => {
      const s = atDestination('frist', REGELSTAND)
      const offer = inHand(s)!
      const later = act(s, { type: 'tick', at: offer.deadline + 60_000 })
      const paid = later.events.find((e) => e.type === 'auftragErfuellt')
      expect(paid?.type === 'auftragErfuellt' && paid.automatisch).toBe('frist')
      expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(offer.premium)
      expect(strafe(later.events)).toBe(0)
      expect(inHand(later.state)).toBeUndefined()
      expect(flagship(ada(later.state)).cargo.some((c) => c.auftrag === offer.id)).toBe(false)
      expect(ada(later.state).quittungen?.map((q) => q.id)).toEqual([offer.id])
    })

    it('still charges the penalty when the ship lies there without the lot', () => {
      const s = atDestination('leer', REGELSTAND)
      const offer = inHand(s)!
      const empty = withShip(s, {
        cargo: flagship(ada(s)).cargo.filter((c) => c.goodId !== offer.goodId),
      })
      const later = act(empty, { type: 'tick', at: offer.deadline + 60_000 })
      expect(later.events.some((e) => e.type === 'auftragVerfallen')).toBe(true)
      expect(later.events.some((e) => e.type === 'auftragErfuellt')).toBe(false)
    })

    it('keeps the receipt only until the ship sails', () => {
      const s = atDestination('quittung', REGELSTAND)
      const offer = inHand(s)!
      const later = act(s, { type: 'tick', at: offer.deadline + 60_000 }).state
      const elsewhere = [...ctx.portsById.keys()].find((p) => p !== offer.to)!
      const set = act(later, { type: 'setCourse', to: elsewhere, by: 'a' }).state
      const away = act(set, { type: 'tick', at: flagship(ada(set)).voyage!.departsAt + 1 }).state
      expect(ada(away).quittungen).toEqual([])
    })

    it('hands the lot over at the season’s close to a ship lying there', () => {
      const s = atDestination('schluss', REGELSTAND)
      const offer = inHand(s)!
      const closing = { ...s, endsAt: s.now + 60_000 }
      const end = act(closing, { type: 'tick', at: closing.endsAt })
      expect(end.state.phase).toBe('over')
      const paid = end.events.find((e) => e.type === 'auftragErfuellt')
      expect(paid?.type === 'auftragErfuellt' && paid.automatisch).toBe('schluss')
      expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(offer.premium)
      // The lot went to the consignee, not into the closing sale.
      const sold = end.events.filter((e) => e.type === 'sold' && e.goodId === offer.goodId)
      const aboard = flagship(ada(s)).cargo.filter((c) => c.goodId === offer.goodId).length
      expect(sold.length).toBe(aboard - 1)
    })
  })
})

describe('Edition 7: orders in the plural', () => {
  /** Ada holding the order she was offered, and offered a second beside it. */
  function twoOrders(seed: string, regeln: number): GameState {
    const s = act(anOffer(seed, regeln), { type: 'acceptAuftrag', by: 'a' }).state
    const first = inHand(s)!
    return withOrder(s, { ...first, id: 'a:zwei', status: 'angeboten', deadline: first.deadline + 1 })
  }

  it('takes up a second order beside the first, and hands each over by name', () => {
    const s = act(twoOrders('zwei', REGELSTAND), { type: 'acceptAuftrag', by: 'a' }).state
    expect(takenAuftraege(ada(s)).map((a) => a.status)).toEqual(['angenommen', 'angenommen'])
    const lots = flagship(ada(s)).cargo.filter((c) => c.auftrag)
    expect(new Set(lots.map((c) => c.auftrag)).size).toBe(2)

    const there = withShip(s, { nodeId: inHand(s)!.to, voyage: null })
    const second = act(there, { type: 'deliverAuftrag', id: 'a:zwei', by: 'a' })
    expect(second.events.some((e) => e.type === 'auftragErfuellt')).toBe(true)
    expect(takenAuftraege(ada(second.state)).map((a) => a.id)).not.toContain('a:zwei')
    expect(flagship(ada(second.state)).cargo.some((c) => c.auftrag === inHand(s)!.id)).toBe(true)
    const first = act(second.state, { type: 'deliverAuftrag', by: 'a' })
    expect(takenAuftraege(ada(first.state))).toEqual([])
  })

  it('gives up one order by name and keeps the other', () => {
    const s = act(twoOrders('eins', REGELSTAND), { type: 'acceptAuftrag', by: 'a' }).state
    const given = act(s, { type: 'declineAuftrag', id: 'a:zwei', by: 'a' })
    expect(given.events.some((e) => e.type === 'auftragVerfallen')).toBe(true)
    expect(takenAuftraege(ada(given.state)).map((a) => a.id)).toEqual([inHand(s)!.id])
  })

  it('holds a house to one order at a time on an earlier edition', () => {
    const s = twoOrders('frueher', 6)
    expect(act(s, { type: 'acceptAuftrag', by: 'a' }).events[0]?.type).toBe('rejected')
    for (const port of [...ctx.portsById.keys()].slice(0, 40)) {
      expect(auftragOnArrival(ctx, s, ada(s), port)).toBeNull()
    }
  })
})

describe('Frachtaufträge brought in mid-season', () => {
  it('begin from that moment on, and move nothing behind it', () => {
    // Asked for on a live table: switching the term on would re-deal every
    // port call already made, so it is an action with a place in the log.
    const s = table('spaeter', false)
    const on = act(s, { type: 'enableAuftraege' })
    expect(on.state.config.auftraege).toBe(true)
    expect(on.events.some((e) => e.type === 'auftraegeEnabled')).toBe(true)
    const season = (t: GameState) => JSON.stringify({ ...t, config: null, seq: 0 })
    expect(season(on.state)).toBe(season(s))

    // And the next harbours may now have one.
    let t = withShip(on.state, { portCalls: 5 })
    let offered = false
    for (const port of [...ctx.portsById.keys()].slice(0, 40)) {
      if (auftragOnArrival(ctx, t, ada(t), port)) offered = true
    }
    expect(offered).toBe(true)
    t = on.state
    expect(act(t, { type: 'enableAuftraege' }).events[0]?.type).toBe('rejected')
  })
})

describe('Edition 4: the open board', () => {
  const HOUR = 3_600_000

  function openTable(seed: string, regeln = REGELSTAND): GameState {
    return replay(
      ctx,
      createGame(ctx, {
        seed,
        travel: 'echtzeit',
        minutesPerPip: 1,
        durationHours: 400,
        angebot: 'zufaellig',
        auftraege: true,
        regeln,
      }),
      [
        { type: 'tick', at: T },
        { type: 'join', playerId: 'a', name: 'Ada' },
        { type: 'join', playerId: 'b', name: 'Bo' },
        { type: 'start' },
      ],
    )
  }

  /** Let the clock run an hour at a time until a notice goes up. */
  function untilPosted(s: GameState, hours = 200): { state: GameState; events: readonly GameEvent[] } {
    for (let h = 1; h <= hours; h++) {
      const r = act(s, { type: 'tick', at: s.now + HOUR })
      if (openBoard(r.state).length > 0) return { state: r.state, events: r.events }
      s = r.state
    }
    throw new Error('nothing was posted')
  }

  /** Put Ada's ship in a harbour, tied up, as if she had just sailed in. */
  const lyingAt = (s: GameState, port: string, who = 'a'): GameState => ({
    ...s,
    players: s.players.map((p) =>
      p.id === who
        ? {
            ...p,
            fleet: p.fleet.map((v) => ({ ...v, nodeId: port, voyage: null, cameFrom: null })),
          }
        : p,
    ),
  })

  it('never comes to a table on an earlier edition', () => {
    let s = openTable('frueher', 3)
    for (let h = 0; h < 150; h++) s = act(s, { type: 'tick', at: s.now + HOUR }).state
    expect(openBoard(s)).toEqual([])
  })

  it('goes up now and then, where nobody is lying', () => {
    const { state, events } = untilPosted(openTable('aushang', 6))
    const open = openBoard(state)[0]!
    const posted = events.find((e) => e.type === 'auftragAusgeschrieben')
    expect(posted && posted.type === 'auftragAusgeschrieben' && posted.from).toBe(open.from)
    expect(state.players.some((p) => flagship(p).nodeId === open.from)).toBe(false)
    expect(exportsAt(ctx, state, open.from)).toContain(open.goodId)
    expect(exportsAt(ctx, state, open.to)).not.toContain(open.goodId)
    // And on edition 6, while it hangs there, no second one goes up beside it.
    let s = state
    for (let h = 0; h < 20; h++) {
      const r = act(s, { type: 'tick', at: s.now + HOUR })
      expect(r.events.some((e) => e.type === 'auftragAusgeschrieben')).toBe(false)
      s = r.state
    }
  })

  it('has two notices up at most since edition 7, never on one quay', () => {
    let s = openTable('zwei-aushaenge')
    let most = 0
    for (let h = 0; h < 200; h++) {
      s = act(s, { type: 'tick', at: s.now + HOUR }).state
      const board = openBoard(s)
      most = Math.max(most, board.length)
      expect(board.length).toBeLessThanOrEqual(2)
      expect(new Set(board.map((o) => o.from)).size).toBe(board.length)
    }
    expect(most).toBe(2)
  })

  it('goes up rarely: about once a day across many seasons', () => {
    let posted = 0
    const days = 20
    for (let n = 0; n < days; n++) {
      // A notice that stays up blocks the next, so each season is watched
      // for one day after the board has been cleared.
      let s = openTable(`selten-${n}`)
      for (let h = 0; h < 24; h++) {
        const r = act(s, { type: 'tick', at: s.now + HOUR })
        if (r.events.some((e) => e.type === 'auftragAusgeschrieben')) posted++
        s = r.state
      }
    }
    expect(posted / days).toBeGreaterThan(0.3)
    expect(posted / days).toBeLessThan(1.5)
  })

  it('comes down again when nobody comes for it in a day', () => {
    const { state } = untilPosted(openTable('vergessen'))
    const open = openBoard(state)[0]!
    const r = act(state, { type: 'tick', at: open.expiresAt + 1 })
    expect(openBoard(r.state).map((o) => o.id)).not.toContain(open.id)
    expect(r.events.some((e) => e.type === 'auftragZurueckgezogen')).toBe(true)
  })

  it('goes to the first house to tie up, and the clock starts only then', () => {
    const { state } = untilPosted(openTable('wettlauf'))
    const open = openBoard(state)[0]!
    const s = lyingAt(state, open.from)
    const offer = auftragOnArrival(ctx, s, ada(s), open.from)!
    expect(offer).toMatchObject({ id: open.id, to: open.to, offen: true, status: 'angeboten' })
    expect(offer.deadline).toBe(s.now + DEADLINE_FACTOR * open.sailingMs)

    const taken = act(withOrder(s, offer), { type: 'acceptAuftrag', by: 'a' })
    expect(openBoard(taken.state).map((o) => o.id)).not.toContain(open.id)
    const event = taken.events.find((e) => e.type === 'auftragAngenommen')
    expect(event && event.type === 'auftragAngenommen' && event.offen).toBe(true)
    expect(inHand(taken.state)?.status).toBe('angenommen')
  })

  it('is gone for a second house in the same harbour once the first says yes', () => {
    const { state } = untilPosted(openTable('zuspaet'))
    const open = openBoard(state)[0]!
    let s = lyingAt(lyingAt(state, open.from, 'a'), open.from, 'b')
    const offer = auftragOnArrival(ctx, s, ada(s), open.from)!
    s = { ...s, players: s.players.map((p) => ({ ...p, auftrag: offer })) }
    s = act(s, { type: 'acceptAuftrag', by: 'a' }).state
    const bo = s.players.find((p) => p.id === 'b')!
    expect(bo.auftrag ?? null).toBeNull()
    expect(act(s, { type: 'acceptAuftrag', by: 'b' }).events[0]?.type).toBe('rejected')
  })

  it('is put to a house that already holds an order only since edition 7', () => {
    const { state } = untilPosted(openTable('besetzt', 6))
    const open = openBoard(state)[0]!
    const held: Frachtauftrag = {
      id: 'a:1:x',
      goodId: open.goodId,
      from: open.to,
      to: open.to,
      premium: 100_000,
      sailingMs: HOUR,
      deadline: state.now + 5 * HOUR,
      status: 'angenommen',
    }
    const s = lyingAt(state, open.from)
    const holding = {
      ...s,
      players: s.players.map((p) => (p.id === 'a' ? { ...p, auftraege: [held] } : p)),
    }
    expect(auftragOnArrival(ctx, holding, ada(holding), open.from)).toBeNull()
    const now = { ...holding, config: { ...holding.config, manyOrders: true } }
    expect(auftragOnArrival(ctx, now, ada(now), open.from)).toMatchObject({ id: open.id })
  })

  it('stays up for the others when the first house says no', () => {
    const { state } = untilPosted(openTable('nein'))
    const open = openBoard(state)[0]!
    const s = lyingAt(state, open.from)
    const offered = withOrder(s, auftragOnArrival(ctx, s, ada(s), open.from))
    const declined = act(offered, { type: 'declineAuftrag', by: 'a' }).state
    expect(openBoard(declined)).toContainEqual(open)
  })
})

describe('the lots that stand for orders', () => {
  const lot = (uid: string, goodId: number, more: Partial<CargoItem> = {}): CargoItem => ({
    uid,
    goodId,
    pricePaid: 100_000,
    boughtAt: 'x',
    boughtRound: 0,
    ...more,
  })
  const order = (id: string, goodId: number, deadline: number) =>
    ({ id, goodId, deadline, to: 'y', from: 'x', premium: 1, sailingMs: 1, status: 'angenommen' }) as unknown as Frachtauftrag
  const house = (...orders: Frachtauftrag[]) => ({ auftraege: orders }) as unknown as PlayerState

  it('marks one lot for one order, and leaves the rest of that good plain', () => {
    const claimed = claimedLots(house(order('o1', 5, 10)), [lot('a', 5, { auftrag: 'o1' }), lot('b', 5), lot('c', 5)])
    expect([...claimed.keys()]).toEqual(['a'])
  })

  it('marks two lots of the same good for two orders of it', () => {
    const claimed = claimedLots(house(order('o1', 5, 10), order('o2', 5, 20)), [lot('a', 5), lot('b', 5), lot('c', 5)])
    expect(claimed.size).toBe(2)
    expect(new Set([...claimed.values()].map((o) => o.id))).toEqual(new Set(['o1', 'o2']))
  })

  it('moves the mark to a lot bought again after the shipper’s was sold', () => {
    const one = house(order('o1', 5, 10))
    expect(claimedLots(one, [lot('x', 7)]).size).toBe(0)
    const claimed = claimedLots(one, [lot('x', 7), lot('new', 5)])
    expect([...claimed.keys()]).toEqual(['new'])
  })

  it('prefers a sound lot to a damaged one, as delivery does', () => {
    const claimed = claimedLots(house(order('o1', 5, 10)), [lot('wet', 5, { damaged: true }), lot('dry', 5)])
    expect([...claimed.keys()]).toEqual(['dry'])
  })
})
