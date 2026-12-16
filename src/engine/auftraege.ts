import type { EngineContext } from './context'
import { exportsAt } from './market'
import { castOffMs, closureAt, voyageTimesFrom } from './selectors'
import {
  flagship,
  type CargoItem,
  type Frachtauftrag,
  type GameState,
  type OffenerAuftrag,
  type PlayerState,
  type VehicleInstance,
} from './state'
import type { GoodId, PortId } from './types'
import { nextFloat, pick, seedFrom, type RngState } from './rng'

/**
 * Frachtaufträge: the reason to sail somewhere far.
 *
 * Left to itself a season settles into short hops between neighbours, each
 * worth a sale or two. Now and then a shipper on the quay has a lot that has
 * to go a long way, by a stated hour, and pays well over the market for it.
 * The order is offered, never imposed; it is for *a lot of* the good, so the
 * weather taking the one bought for it is a setback and not the end; and
 * missing the hour costs nothing but the premium that was not earned.
 *
 * Everything here is decided from the game itself, so the server and every
 * device agree on the offer without it being sent anywhere.
 */

/** The orders a house has taken up, soonest due first. */
export function takenAuftraege(player: PlayerState): readonly Frachtauftrag[] {
  return [...(player.auftraege ?? [])].sort((a, b) => a.deadline - b.deadline)
}

/** The notices up on the open board. */
export function openBoard(state: GameState): readonly OffenerAuftrag[] {
  return state.offeneAuftraege ?? []
}

/**
 * The lot an order is delivered with: the shipper's own if it is still
 * sound, else a sound one of the house's, else whichever is left.
 */
export function lotForAuftrag(
  cargo: readonly CargoItem[],
  auftrag: { readonly id: string; readonly goodId: number },
): CargoItem | undefined {
  const his = cargo.filter((c) => c.auftrag === auftrag.id)
  const own = cargo.filter((c) => !c.auftrag && c.goodId === auftrag.goodId)
  return his.find((c) => !c.damaged) ?? own.find((c) => !c.damaged) ?? his[0] ?? own[0]
}

/**
 * Which lot aboard stands for which order: one each, the lot it would be
 * delivered with, soonest deadline first. Two orders for coffee claim two
 * lots of coffee; one order claims one, and the rest is ordinary cargo.
 */
export function claimedLots(
  player: PlayerState,
  cargo: readonly CargoItem[],
): ReadonlyMap<string, Frachtauftrag> {
  const claimed = new Map<string, Frachtauftrag>()
  for (const auftrag of takenAuftraege(player)) {
    const lot = lotForAuftrag(
      cargo.filter((c) => !claimed.has(c.uid)),
      auftrag,
    )
    if (lot) claimed.set(lot.uid, auftrag)
  }
  return claimed
}

/** One port call in four, roughly once a day for a house at sea. */
export const OFFER_CHANCE = 0.25
/**
 * The premium, per pip of the ordinary voyage. At thirty minutes a pip that
 * is 50.000 an hour, about eight times what a lot ordinarily earns — worth a
 * long detour, not enough to decide a season on its own. Counted in pips
 * rather than hours so that a faster or slower table pays the same for the
 * same distance.
 */
export const PREMIUM_PER_PIP = 25_000
/** The hour to deliver by, as a multiple of the ordinary sailing time. */
export const DEADLINE_FACTOR = 2
/** What is left of the premium when the lot handed over met the weather. */
export const DAMAGED_PREMIUM_RATE = 0.75
/** The Konventionalstrafe for an order not kept, as a share of its premium. */
export const PENALTY_RATE = 0.25

/**
 * What an order not kept costs: the Konventionalstrafe, and the shipper's
 * lot at its buying price if it can no longer be handed back.
 */
export function auftragPenalty(
  ctx: EngineContext,
  auftrag: Frachtauftrag,
  lotReturned: boolean,
): number {
  const strafe = Math.round((auftrag.premium * PENALTY_RATE) / 1000) * 1000
  const lot = lotReturned ? 0 : (ctx.goodsById.get(auftrag.goodId)?.buy ?? 0)
  return strafe + lot
}
/**
 * Where an order may be bound, as a band of the harbours reachable from here
 * ranked by sailing time: far, but not the far side of the furthest ocean.
 * A band rather than hours, so a small plan has orders as well as a large.
 */
const BAND: readonly [number, number] = [0.6, 0.9]

/**
 * What a shipper on the quay offers a house as its ship makes port.
 *
 * An offer not taken up lapses when the ship sails, so one still standing
 * from the last harbour goes; orders taken up are not touched. Before
 * edition 7 a house under contract is offered nothing. Otherwise the quay may
 * have something: decided by a stream of its own, seeded from the game and
 * the port call, so it neither disturbs nor is disturbed by the dice, the
 * weather and the cards.
 */
export function auftragOnArrival(
  ctx: EngineContext,
  state: GameState,
  player: PlayerState,
  portId: PortId,
): Frachtauftrag | null {
  if (!state.config.manyOrders && (player.auftraege ?? []).length > 0) return null
  if (!state.config.auftraege || state.config.travel !== 'echtzeit') return null

  // The open board comes first: it is the order everyone is racing for, and
  // the house that made it here has won the race to be asked.
  const open = openBoard(state).find((o) => o.from === portId)
  if (open && !closureAt(state, portId)) return offerOf(state, open)

  const ship = flagship(player)
  // The home port is call one; the first harbour after it is for finding
  // one's feet.
  if ((ship.portCalls ?? 0) < 3) return null

  let rng = seedFrom(`auftrag:${state.rng.s}:${player.id}:${ship.portCalls}:${portId}`)
  const [roll, afterRoll] = nextFloat(rng)
  rng = afterRoll
  if (roll >= OFFER_CHANCE) return null
  if (closureAt(state, portId)) return null

  const goods = exportsAt(ctx, state, portId).filter((g) => (state.bankStock[g] ?? 0) > 0)
  if (goods.length === 0) return null
  const [goodId, afterGood] = pick(goods, rng)
  rng = afterGood

  const bound = boundFor(ctx, state, ship, portId, goodId, rng)
  if (!bound) return null

  return {
    id: `${player.id}:${ship.portCalls}:${portId}`,
    goodId,
    from: portId,
    to: bound.to,
    premium: bound.premium,
    sailingMs: bound.sailingMs,
    deadline: deadlineFor(state, bound.sailingMs),
    status: 'angeboten',
  }
}

/**
 * The order a shipper here would offer if asked outright: no roll, and no
 * grace for the first harbours. Only the tutorial asks, because it
 * has to show an order and cannot wait a day for the dice to bring one.
 */
export function auftragFor(
  ctx: EngineContext,
  state: GameState,
  player: PlayerState,
  portId: PortId,
): Frachtauftrag | null {
  const ship = flagship(player)
  const rng = seedFrom(`tutorial:${state.rng.s}:${player.id}:${portId}`)
  for (const goodId of exportsAt(ctx, state, portId)) {
    if ((state.bankStock[goodId] ?? 0) === 0) continue
    const bound = boundFor(ctx, state, ship, portId, goodId, rng, TUTORIAL_VOYAGE_MS)
    if (!bound) continue
    return {
      id: `${player.id}:tutorial:${portId}`,
      goodId,
      from: portId,
      to: bound.to,
      premium: bound.premium,
      sailingMs: bound.sailingMs,
      // Time to read as well as to sail: on the practice table's quick clock
      // twice the voyage ran out while the lesson was still being read.
      deadline: Math.max(
        deadlineFor(state, bound.sailingMs),
        Math.min(state.now + TUTORIAL_DEADLINE_MS, state.endsAt > 0 ? state.endsAt : Infinity),
      ),
      status: 'angeboten',
    }
  }
  return null
}

/**
 * How long the tutorial's delivery should take, loading included: long enough
 * to be a voyage, short enough that a learner is not left waiting for it.
 * The order nearest the middle of it is chosen.
 */
const TUTORIAL_VOYAGE_MS: readonly [number, number] = [60_000, 90_000]
/** And at least this long to deliver it in, the reading included. */
const TUTORIAL_DEADLINE_MS = 30 * 60_000

/** Twice the ordinary voyage from now, and never after the season closes. */
function deadlineFor(state: GameState, sailingMs: number): number {
  return state.endsAt > 0
    ? Math.min(state.now + DEADLINE_FACTOR * sailingMs, state.endsAt)
    : state.now + DEADLINE_FACTOR * sailingMs
}

/**
 * Where a lot loaded here is to go, and what it pays: a far harbour that does
 * not ship the good itself, priced by the pips of the ordinary voyage there.
 * Null where there is no such harbour, or the season would not last the trip.
 */
function boundFor(
  ctx: EngineContext,
  state: GameState,
  ship: VehicleInstance,
  portId: PortId,
  goodId: GoodId,
  rng: RngState,
  /** A voyage of about this long, instead of one from the far band: the tutorial's. */
  within?: readonly [number, number],
): { to: PortId; sailingMs: number; premium: number } | null {
  // Sailing times from this berth, as a ship lying here would be quoted them.
  const here = { ...ship, nodeId: portId, voyage: null, cameFrom: null }
  const times = voyageTimesFrom(ctx, state, here)
  const castOff = castOffMs(state, here)
  const reachable = [...ctx.portsById.keys()]
    .filter((p) => p !== portId && times.has(p))
    .sort((a, b) => times.get(a)! - times.get(b)! || a.localeCompare(b))
  // Somewhere that wants it: a harbour that ships the good itself pays
  // nothing over the odds for more of it.
  const wants = (p: PortId) => !exportsAt(ctx, state, p).includes(goodId)
  let to: PortId | undefined
  if (within) {
    const [min, max] = within
    const mid = (min + max) / 2
    const off = (p: PortId) => Math.abs(times.get(p)! + castOff - mid)
    const fitting = reachable.filter((p) => {
      const ms = times.get(p)! + castOff
      return wants(p) && ms >= min && ms <= max
    })
    // None in the window: the nearest to it will have to do.
    ;[to] = [...(fitting.length > 0 ? fitting : reachable.filter(wants))].sort(
      (a, b) => off(a) - off(b) || a.localeCompare(b),
    )
  } else {
    const [lo, hi] = BAND
    const band = reachable
      .slice(Math.floor(reachable.length * lo), Math.ceil(reachable.length * hi))
      .filter(wants)
    if (band.length > 0) [to] = pick(band, rng)
  }
  if (to === undefined) return null

  const sailingMs = times.get(to)! + castOff
  // Not an order nobody could keep: the season has to last the voyage with
  // room to spare, and the hour never falls after it closes.
  if (state.endsAt > 0 && state.now + 1.25 * sailingMs > state.endsAt) return null
  const pipMs = state.config.realtime.minutesPerPip * 60_000
  const premium = Math.max(
    10_000,
    Math.round((PREMIUM_PER_PIP * (sailingMs / pipMs)) / 10_000) * 10_000,
  )
  return { to, sailingMs, premium }
}

/**
 * Edition 4: the open board.
 *
 * Now and then a shipper chalks an order up on the quay for whoever gets
 * there first. There are never more on the plan than the edition allows —
 * one, and two since edition 7 — never two on one quay; a notice is rolled
 * for once an hour of the season, and comes down again if nobody has come
 * for it in a day. Everything it needs comes from the game, on a
 * stream of its own, so every device chalks up the same order at the same
 * hour and the dice are none the wiser.
 */
export const OPEN_CHANCE_PER_HOUR = 1 / 16
/** How long a notice stays up before the shipper gives up waiting. */
export const OPEN_LISTING_MS = 24 * 3_600_000

export function openBoardRoll(
  ctx: EngineContext,
  state: GameState,
  hour: number,
): OffenerAuftrag | null {
  const board = openBoard(state)
  if (board.length >= (state.config.openBoardSize ?? 1) || state.players.length === 0) return null
  let rng = seedFrom(`offen:${state.rng.s}:${hour}`)
  const [roll, afterRoll] = nextFloat(rng)
  rng = afterRoll
  if (roll >= OPEN_CHANCE_PER_HOUR) return null

  // Somewhere nobody is lying already: a notice that goes to whoever happens
  // to be tied up beneath it is not a race.
  const occupied = new Set(
    state.players.flatMap((p) => p.fleet.filter((v) => !v.voyage).map((v) => v.nodeId)),
  )
  const quays = [...ctx.portsById.keys()].filter(
    (p) =>
      !occupied.has(p) &&
      !board.some((o) => o.from === p) &&
      !closureAt(state, p) &&
      exportsAt(ctx, state, p).some((g) => (state.bankStock[g] ?? 0) > 0),
  )
  if (quays.length === 0) return null
  const [from, afterPort] = pick(quays, rng)
  rng = afterPort
  const goods = exportsAt(ctx, state, from).filter((g) => (state.bankStock[g] ?? 0) > 0)
  const [goodId, afterGood] = pick(goods, rng)
  rng = afterGood

  const bound = boundFor(ctx, state, flagship(state.players[0]!), from, goodId, rng)
  if (!bound) return null
  // Room for somebody to get there first, and then to make the voyage.
  const expiresAt = state.now + OPEN_LISTING_MS
  if (state.endsAt > 0 && expiresAt + 1.25 * bound.sailingMs > state.endsAt) return null

  return {
    id: `offen:${hour}:${from}`,
    goodId,
    from,
    to: bound.to,
    premium: bound.premium,
    sailingMs: bound.sailingMs,
    expiresAt,
  }
}

/** The open order as it is put to the house that made port beneath it. */
export function offerOf(state: GameState, open: OffenerAuftrag): Frachtauftrag {
  return {
    id: open.id,
    goodId: open.goodId,
    from: open.from,
    to: open.to,
    premium: open.premium,
    sailingMs: open.sailingMs,
    deadline: deadlineFor(state, open.sailingMs),
    status: 'angeboten',
    offen: true,
  }
}
