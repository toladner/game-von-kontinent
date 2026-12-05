import { describe, expect, it } from 'vitest'
import { packById } from '@content/packs'
import { createContext } from './context'
import { createGame } from './setup'
import { applyAction, replay } from './reducer'
import { exportsAt } from './market'
import { voyageEndsAt } from './selectors'
import { flagship, type Frachtauftrag, type GameState, type VehicleInstance } from './state'
import type { GameAction, GameEvent } from './actions'
import {
  auftragOnArrival,
  DAMAGED_PREMIUM_RATE,
  DEADLINE_FACTOR,
  OFFER_CHANCE,
  PENALTY_RATE,
  PREMIUM_PER_PIP,
} from './auftraege'

const ctx = createContext(packById('welt'))
const T = 1_800_000_000_000

function table(seed: string, auftraege = true): GameState {
  return replay(
    ctx,
    createGame(ctx, {
      seed,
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
function anOffer(seed: string): GameState {
  let s = withShip(table(seed), { portCalls: 5 })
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

    expect(now.auftrag?.status).toBe('angenommen')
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
    const offer = ada(s).auftrag!
    const given = act(s, { type: 'declineAuftrag', by: 'a' })
    const penalty = Math.round((offer.premium * PENALTY_RATE) / 1000) * 1000
    expect(ada(given.state).auftrag).toBeNull()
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
  function atDestination(seed: string): GameState {
    const s = act(anOffer(seed), { type: 'acceptAuftrag', by: 'a' }).state
    return withShip(s, { nodeId: ada(s).auftrag!.to, voyage: null })
  }

  it('pays the market price for the lot and the premium on top', () => {
    const s = atDestination('abliefern')
    const offer = ada(s).auftrag!
    const done = act(s, { type: 'deliverAuftrag', by: 'a' })
    const paid = done.events.find((e) => e.type === 'auftragErfuellt')
    expect(paid?.type === 'auftragErfuellt' && paid.premium).toBe(offer.premium)
    expect(paid?.type === 'auftragErfuellt' && paid.damaged).toBe(false)
    const price = paid?.type === 'auftragErfuellt' ? paid.price : 0
    expect(ada(done.state).cash).toBe(ada(s).cash + price + offer.premium)
    expect(ada(done.state).auftrag).toBeNull()
  })

  it('cuts the premium for a lot the weather got at', () => {
    const s = atDestination('nass')
    const offer = ada(s).auftrag!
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
    const offer = ada(s).auftrag!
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
    const offer = ada(s).auftrag!
    const late = act(s, { type: 'tick', at: offer.deadline + 1 })
    const penalty = Math.round((offer.premium * PENALTY_RATE) / 1000) * 1000
    expect(ada(late.state).auftrag).toBeNull()
    // Measured on the charge itself: the hours ticked through turn market
    // cards too, and those move the cash on their own.
    expect(strafe(late.events)).toBe(penalty)
    expect(flagship(ada(late.state)).cargo.some((c) => c.auftrag)).toBe(false)
    const said = late.events.find((e) => e.type === 'auftragVerfallen')
    expect(said?.type === 'auftragVerfallen' && said.aufgegeben).toBe(false)
  })

  it('charges for the shipper’s lot as well, when it is no longer there', () => {
    const s = act(anOffer('weg'), { type: 'acceptAuftrag', by: 'a' }).state
    const offer = ada(s).auftrag!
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

  it('waits for the merchant once the ship has made port in time', () => {
    const s = atDestination('rechtzeitig')
    const offer = ada(s).auftrag!
    const later = act(s, { type: 'tick', at: offer.deadline + 60_000 }).state
    expect(ada(later).auftrag?.status).toBe('angenommen')
    const done = act(later, { type: 'deliverAuftrag', by: 'a' })
    expect(done.events.some((e) => e.type === 'auftragErfuellt')).toBe(true)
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
