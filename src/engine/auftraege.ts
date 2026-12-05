import type { EngineContext } from './context'
import { exportsAt } from './market'
import { castOffMs, closureAt, voyageTimesFrom } from './selectors'
import {
  flagship,
  type CargoItem,
  type Frachtauftrag,
  type GameState,
  type PlayerState,
} from './state'
import type { PortId } from './types'
import { nextFloat, pick, seedFrom } from './rng'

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
 * What becomes of a house's order as its ship makes port.
 *
 * An offer not taken up lapses when the ship sails, so one still standing
 * from the last harbour goes. An order taken up stays. And if the house has
 * none, the quay may have one: decided by a stream of its own, seeded from
 * the game and the port call, so it neither disturbs nor is disturbed by the
 * dice, the weather and the cards.
 */
export function auftragOnArrival(
  ctx: EngineContext,
  state: GameState,
  player: PlayerState,
  portId: PortId,
): Frachtauftrag | null {
  const held = player.auftrag ?? null
  if (held?.status === 'angenommen') return held
  if (!state.config.auftraege || state.config.travel !== 'echtzeit') return null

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

  // Sailing times from this berth, as a ship lying here would be quoted them.
  const here = { ...ship, nodeId: portId, voyage: null, cameFrom: null }
  const times = voyageTimesFrom(ctx, state, here)
  const reachable = [...ctx.portsById.keys()]
    .filter((p) => p !== portId && times.has(p))
    .sort((a, b) => times.get(a)! - times.get(b)! || a.localeCompare(b))
  const [lo, hi] = BAND
  const band = reachable
    .slice(Math.floor(reachable.length * lo), Math.ceil(reachable.length * hi))
    // Somewhere that wants it: a harbour that ships the good itself pays
    // nothing over the odds for more of it.
    .filter((p) => !exportsAt(ctx, state, p).includes(goodId))
  if (band.length === 0) return null
  const [to] = pick(band, rng)

  const sailingMs = times.get(to)! + castOffMs(state, here)
  // Not an order nobody could keep: the season has to last the voyage with
  // room to spare, and the hour never falls after it closes.
  if (state.endsAt > 0 && state.now + 1.25 * sailingMs > state.endsAt) return null
  const pipMs = state.config.realtime.minutesPerPip * 60_000
  const premium = Math.max(
    10_000,
    Math.round((PREMIUM_PER_PIP * (sailingMs / pipMs)) / 10_000) * 10_000,
  )

  return {
    id: `${player.id}:${ship.portCalls}:${portId}`,
    goodId,
    from: portId,
    to,
    premium,
    sailingMs,
    deadline:
      state.endsAt > 0
        ? Math.min(state.now + DEADLINE_FACTOR * sailingMs, state.endsAt)
        : state.now + DEADLINE_FACTOR * sailingMs,
    status: 'angeboten',
  }
}
