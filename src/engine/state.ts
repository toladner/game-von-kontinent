import type { Localized } from '../i18n/locale'
import type {
  Continent,
  GoodCategory,
  GoodId,
  Money,
  NodeId,
  PortId,
  RuleConfig,
  Vehicle,
} from './types'
import type { RngState } from './rng'
import type { Persona } from './persona'

export interface CargoItem {
  readonly uid: string
  readonly goodId: GoodId
  /** What the Exportbank actually charged. Drives every loss-price rule. */
  readonly pricePaid: Money
  readonly boughtAt: PortId
  readonly boughtRound: number
  /**
   * Spoiled by weather. Absent on everything bought before the erweiterte
   * Konjunktur had a card for it, and on every posten that never met a storm,
   * which is why it is optional rather than false.
   */
  readonly damaged?: boolean
  /**
   * Handed over free by the shipper of the Frachtauftrag with this id. The
   * house's to sell like any other lot — the order only wants *a* lot of the
   * good at the far end — but if the order fails, this one goes back to the
   * shipper, or is paid for if it is gone.
   */
  readonly auftrag?: string
}

/**
 * A voyage under way. The ship is between `nodeId` and `route[0]`, and will
 * be there at `legArrivesAt`. Everything is absolute epoch milliseconds, so a
 * client that was asleep for six hours works out the same answer as one that
 * watched the whole way.
 */
export interface Voyage {
  /** Nodes still to be reached, in order. The last one is the destination. */
  readonly route: readonly NodeId[]
  /**
   * The whole voyage as laid out when the course was set: the harbour left
   * behind, every sea mark on the way, and the destination.
   *
   * `route` shrinks leg by leg, which is what the ship needs; this does not,
   * which is what the chart needs. A course drawn from `route` alone starts
   * wherever the ship happens to be and grows shorter as she sails — telling
   * you where she is going but never where she came from.
   */
  readonly plan: readonly NodeId[]
  readonly legStartedAt: number
  readonly legArrivesAt: number
  readonly destination: PortId
  /**
   * When the ship actually casts off. Until then she is still alongside with
   * the hatches open: the course is set, the cargo is being worked, and the
   * merchant may still change their mind and buy something else.
   *
   * Zero on a voyage already under way, and on legs after the first.
   */
  readonly departsAt: number
}

/**
 * One vessel of a trading house.
 *
 * A player begins with a single ship and may buy more. Each carries its own
 * hold and sails its own course, which is what makes it possible to own
 * something you cannot see.
 */
export interface VehicleInstance {
  readonly id: string
  /** The ship's name, so a captain can be written to by more than an id. */
  readonly name: string
  readonly kind: Vehicle
  readonly nodeId: NodeId
  /**
   * The node the ship came from. "Ein Pendeln der Schiffe ... ist verboten" -
   * a ship may not turn around on the spot, so this edge is barred next step.
   *
   * Cleared on arrival in a harbour: "die Reiseroute bleibt dem Spieler
   * überlassen", and a captain who has paid for a full port call may put about
   * and leave the way they came. Only the flinch at sea stays forbidden.
   */
  readonly cameFrom: NodeId | null
  /**
   * How many harbours this ship has tied up in, counting the one she is lying
   * in now. Nothing in the rules turns on it; it is the name of the port call,
   * so that anything wanting one arrangement per visit — the Wohin? chart's
   * draw, for one — has something to reckon from that stands still while the
   * ship does and moves on when she does.
   *
   * A count rather than the hour of arrival because the clock only runs in
   * real-time play: `now` is carried by the tick action, and a game played in
   * rounds never sends one.
   */
  readonly portCalls: number
  /** Turns still to be sat out, e.g. after ramming another ship. */
  readonly skipTurns: number
  /** Null when lying still. Only used in real-time play. */
  readonly voyage: Voyage | null
  readonly cargo: readonly CargoItem[]
  /** Goods bought during the current port call; max 2, never twice the same. */
  readonly purchasesThisVisit: readonly GoodId[]
  /**
   * Set only in a projected view under Sicht "realistisch": this position is
   * the last thing you were told, not where the ship is now.
   */
  readonly unseen?: boolean
  /** Set only in a projected view: another house's vessel you cannot see. */
  readonly hidden?: boolean
}

/** Kept as an alias: a great deal of code speaks of a player's ship. */
export type ShipState = VehicleInstance

/**
 * How a house's ships are drawn on the plan. Only the look: every style
 * sails, loads and suffers the same, in the house colour.
 */
export type ShipStyle = 'frachter' | 'dampfer' | 'schoner' | 'kuemo'
export const SHIP_STYLES: readonly ShipStyle[] = ['frachter', 'dampfer', 'schoner', 'kuemo']

/**
 * The style a house's ships are drawn in. Drawn for it when it sits down (see
 * `firstLook` in the reducer) and changed whenever it likes; a house from a
 * table opened before there were styles gets one from its id instead.
 */
export function shipStyleOf(player: Pick<PlayerState, 'id' | 'schiff'>): ShipStyle {
  if (player.schiff) return player.schiff
  let h = 0
  for (let i = 0; i < player.id.length; i++) h = (Math.imul(h, 31) + player.id.charCodeAt(i)) | 0
  return SHIP_STYLES[Math.abs(h) % SHIP_STYLES.length]!
}

export interface PlayerState {
  readonly id: string
  readonly name: string
  readonly persona: Persona
  readonly colorIndex: number
  /** The look the house chose for its ships; see `shipStyleOf`. */
  readonly schiff?: ShipStyle
  readonly cash: Money
  /** Every vessel the house owns. Never empty. */
  readonly fleet: readonly VehicleInstance[]
  /** The vessel the merchant is personally travelling aboard. */
  readonly aboard: string
  readonly homePort: PortId
  /**
   * False until the player has finished provisioning in their Ausgangshafen.
   * The very first turn is a port visit, not a throw of the dice.
   */
  readonly hasDeparted: boolean
  /** Round in which a levy of each kind was last settled (grace period). */
  readonly levyPaidRound: { readonly steuer: number | null; readonly versicherung: number | null }
  /**
   * The same, on the clock, for real-time play — where the round counter
   * never turns and so could never measure a grace period at all.
   */
  readonly levyPaidAt: { readonly steuer: number | null; readonly versicherung: number | null }
  /** Only meaningful under Sicht "realistisch". */
  readonly knowledge: PlayerKnowledge
  /**
   * A freight order on offer to this house, or taken up by it. One at a
   * time. Absent on every table that does not play with them.
   */
  readonly auftrag?: Frachtauftrag | null
}

/**
 * Ein Frachtauftrag: one lot of a good, to be carried to a harbour far away
 * by a stated hour, for a premium on top of what the lot fetches there.
 *
 * Offered on making port, now and then, by a shipper on that quay; taken up
 * or not before the ship sails again. It is for *a lot of* the good, not for
 * one particular lot: if the weather takes the one bought for it, another
 * bought anywhere will do, as long as it arrives in time.
 */
export interface Frachtauftrag {
  /** Stable for the life of the order; seeds the shipper and consignee. */
  readonly id: string
  readonly goodId: GoodId
  /** Where it was offered, and where the good is loaded. */
  readonly from: PortId
  readonly to: PortId
  readonly premium: Money
  /** The ordinary sailing time from `from` to `to`, quoted with the offer. */
  readonly sailingMs: number
  /** World time by which the ship has to have made port at `to`. */
  readonly deadline: number
  readonly status: 'angeboten' | 'angenommen'
  /** Taken from the open board, where any house could have had it. */
  readonly offen?: boolean
}

/**
 * An order chalked up on the quay for whoever makes that harbour first.
 *
 * The same lot, destination and premium as an ordinary order; what it lacks
 * is a deadline, which starts only once a house has taken it up — the hours
 * spent getting there are the race, not the contract.
 */
export interface OffenerAuftrag {
  readonly id: string
  readonly goodId: GoodId
  readonly from: PortId
  readonly to: PortId
  readonly premium: Money
  readonly sailingMs: number
  /** When the shipper gives up waiting and the notice comes down. */
  readonly expiresAt: number
}

// ---------------------------------------------------------------------------
// Sicht "realistisch": belief, letters and pigeons
// ---------------------------------------------------------------------------

/** What a house last learned about one of its vessels, and when. */
export interface Sighting {
  readonly vehicleId: string
  readonly nodeId: NodeId
  /** World time the news describes — not when it was read. */
  readonly asOf: number
  /** Where the news was written, or seen with one's own eyes. */
  readonly place: PortId | null
  /** Where she was said to be bound, if anywhere. */
  readonly bound: PortId | null
  /** The hold as it stood then. */
  readonly cargo: readonly CargoItem[]
  /** True when the merchant was standing on the deck at the time. */
  readonly firsthand: boolean
}

export interface Letter {
  readonly id: string
  readonly vehicleId: string
  readonly vehicleName: string
  readonly captain: Localized<string>
  readonly writtenAt: number
  readonly writtenIn: PortId
  readonly sighting: Sighting
}

/**
 * A bird in the air. Nobody is told whether it arrives; the only evidence is
 * the world changing, or not.
 */
export interface Pigeon {
  readonly id: string
  readonly playerId: string
  readonly kind: 'befehl' | 'bericht'
  /** The harbour it is flying to — where the sender believed to find someone. */
  readonly toNode: PortId
  readonly sentAt: number
  readonly arrivesAt: number
  /**
   * Decided by the seeded generator the moment it is released, so every
   * device agrees about a bird that never arrives.
   */
  readonly doomed: boolean
  /** For an order: which ship, where to, and where to answer. */
  readonly order?: {
    readonly vehicleId: string
    readonly destination: PortId
    readonly replyTo: PortId | null
  }
  readonly letter?: Letter
}

export interface PlayerKnowledge {
  /** Last known whereabouts of each of the house's own vessels. */
  readonly sightings: Readonly<Record<string, Sighting>>
  /** Letters lying at a harbour, waiting to be fetched in person. */
  readonly waiting: Readonly<Record<string, readonly Letter[]>>
  /** Letters read, newest last. */
  readonly read: readonly Letter[]
  /** The player's own notes. Nothing else remembers for them. */
  readonly notebook: string
}

export type JoinPolicy = 'nur-zu-beginn' | 'jederzeit'

export type Phase =
  /** Players are gathering; nobody has sailed yet. */
  | 'lobby'
  /** Real-time play: everyone acts when they like, there is no turn. */
  | 'laufend'
  /** Waiting for the active player to throw. */
  | 'roll'
  /** Dice thrown; player is picking their way along the sea lanes. */
  | 'move'
  /** A red field is in force and the card must be turned before trading. */
  | 'konjunktur'
  /** Ship lies in a port; buying and selling is open. */
  | 'port'
  /** Move finished on open water; nothing to do but report and hand over. */
  | 'endOfTurn'
  /** Round limit reached; ships run to their last harbour. */
  | 'finalRun'
  | 'over'

export interface MovementState {
  readonly rolled: number
  readonly remaining: number
  /** Nodes visited this move, for drawing the wake. */
  readonly path: readonly NodeId[]
}

export interface PendingCard {
  readonly cardId: string
  readonly drawerId: string
}

/**
 * Weather over one part of the world, under the erweiterte Konjunktur.
 *
 * The printed Hausse and Baisse move every price on the board at once and
 * lapse the moment the visit ends. These hang over one continent for a while,
 * which is what gives a large plan a reason to care where you are: a Baisse
 * in Ostasien is somebody else's problem if you are in the Baltic.
 */
/**
 * A price movement standing over part of the market for a while.
 *
 * Two things can define "part of the market", and they are worth having both
 * of. A continent asks where the sale is being made, which is what gives a
 * map with five oceans a reason to exist. A ware asks what is being sold, and
 * pays no attention to geography at all: a failed coffee harvest lifts coffee
 * in every harbour on the plan, and the merchant who happens to be carrying
 * it is the one it finds. One of the three is always null.
 */
export interface MarketWeather {
  readonly id: string
  /** Shown in the news and on the harbour sheet. */
  readonly title: Localized<string>
  readonly continent: Continent | null
  /** A single ware, named on the Warenkarte. */
  readonly goodId: GoodId | null
  /** A whole column of the Warenverzeichnis — Kolonialwaren, Bergbau, ... */
  readonly category: GoodCategory | null
  readonly percent: number
  /** Round play: the last round it applies to. Null in real-time play. */
  readonly untilRound: number | null
  /** Real-time play: epoch milliseconds it lapses at. Null in round play. */
  readonly untilTime: number | null
}

/**
 * A harbour shut to trade for a while.
 *
 * The one card in the deck that changes the shape of the map rather than the
 * numbers on it. A ship may still sail there — nothing stops her, and the
 * quarantine may well be lifted by the time she arrives, which is the whole
 * interest of it — but while it stands the Kontor is shut and neither buying
 * nor selling is possible.
 */
export interface PortClosure {
  readonly id: string
  /** Shown on the harbour sheet and in the news, e.g. "Gelbfieber in Rio". */
  readonly title: Localized<string>
  readonly portId: PortId
  readonly untilRound: number | null
  readonly untilTime: number | null
}

export interface GameState {
  readonly packId: string
  readonly config: RuleConfig
  readonly rng: RngState
  /** Whether latecomers may still take a ship out. */
  readonly joinPolicy: JoinPolicy
  /**
   * Ausgangshäfen not yet handed out, shuffled at creation. Joining consumes
   * one, which is what lets a player arrive mid-game and still be dealt a
   * harbour deterministically.
   */
  readonly startPortPool: readonly PortId[]
  /** The player who opened the table; only they may start it. */
  readonly hostId: string | null
  /** 1-based; matches the Kegelfigur on the printed round track. */
  readonly round: number
  readonly startPlayerIndex: number
  readonly activeIndex: number
  readonly phase: Phase
  readonly players: readonly PlayerState[]
  /** Remaining Warenkarten per good; the bank owns two of each. */
  /**
   * Trade routes rolled for this table under Angebot "zufällig": which goods
   * each harbour ships. Null means the content pack's own list stands.
   *
   * Part of the state rather than the context because it is decided by the
   * seed, and therefore has to travel with the save, the replay and the wire.
   */
  readonly exports: Readonly<Record<string, readonly GoodId[]>> | null
  /**
   * Regional price weather in force, under the erweiterte Konjunktur. Pruned
   * as rounds pass and as the real-time clock advances, so it never grows.
   */
  readonly weather: readonly MarketWeather[]
  /** Harbours closed to trade, under the erweiterte Konjunktur. */
  readonly closures: readonly PortClosure[]
  readonly bankStock: Readonly<Record<number, number>>
  /** Konjunktur deck as card ids, drawn from the top, returned to the bottom. */
  readonly deck: readonly string[]
  readonly pendingCard: PendingCard | null
  /** Sale price modifier in percent for the current port visit only. */
  readonly saleModifierPercent: number
  /**
   * On a red field the player must sell at least one good the port does not
   * itself export before leaving ("Verkaufszwang").
   */
  readonly mustSellForeign: boolean
  readonly movement: MovementState | null
  /**
   * World clock in epoch milliseconds, advanced only by `tick` actions.
   * The reducer never reads the wall clock itself — that is what keeps a
   * replay of the log identical to the game that was played.
   */
  readonly now: number
  readonly startedAt: number
  /** When the season closes. Zero in round-based play. */
  readonly endsAt: number
  /** The Konjunktur card the world market is currently under, if any. */
  readonly marketCardId: string | null
  readonly marketSince: number
  /**
   * Who the standing card has already settled with — ships that have paid its
   * dues, houses that have taken its money order. Cleared when the next card
   * turns. See `settleStandingCard` for why a world card settles one ship at
   * a time instead of all at once.
   */
  readonly marketSettled: readonly string[]
  /** Birds currently in the air. Empty unless Sicht is "realistisch". */
  readonly pigeons: readonly Pigeon[]
  /** Edition 4: the one order on the open board, if one is chalked up. */
  readonly offenerAuftrag?: OffenerAuftrag | null
  /** The last hour of the season the open board was rolled for. */
  readonly offenGewuerfelt?: number
  readonly seq: number
}

// ---------------------------------------------------------------------------
// Fleet helpers
// ---------------------------------------------------------------------------

/** The vessel the merchant is aboard. Never null: a house always has a ship. */
export function flagship(player: PlayerState): VehicleInstance {
  const v = player.fleet.find((x) => x.id === player.aboard) ?? player.fleet[0]
  if (!v) throw new Error(`${player.name} has no vessel`)
  return v
}

export function vehicleOf(player: PlayerState, vehicleId: string): VehicleInstance | null {
  return player.fleet.find((v) => v.id === vehicleId) ?? null
}

/** Every vessel on the board, with the house that owns it. */
export function allVehicles(
  state: GameState,
): readonly { player: PlayerState; vehicle: VehicleInstance }[] {
  return state.players.flatMap((player) => player.fleet.map((vehicle) => ({ player, vehicle })))
}

/** True when this vessel is lying in a harbour and free to trade. */
export function inPort(vehicle: VehicleInstance, portIds: ReadonlySet<string>): boolean {
  return !vehicle.voyage && portIds.has(vehicle.nodeId)
}

/** How far along the current leg, 0..1. For drawing only. */
export function voyageProgress(voyage: Voyage, now: number): number {
  const span = voyage.legArrivesAt - voyage.legStartedAt
  if (span <= 0) return 1
  return Math.min(1, Math.max(0, (now - voyage.legStartedAt) / span))
}

export function activePlayer(state: GameState): PlayerState {
  const p = state.players[state.activeIndex]
  if (!p) throw new Error('No active player')
  return p
}

export function playerById(state: GameState, id: string): PlayerState {
  const p = state.players.find((x) => x.id === id)
  if (!p) throw new Error(`Unknown player ${id}`)
  return p
}

/** What the whole fleet is carrying, at what it cost. */
export function cargoValue(player: PlayerState): Money {
  return player.fleet.reduce(
    (sum, v) => sum + v.cargo.reduce((s, item) => s + item.pricePaid, 0),
    0,
  )
}

export function fleetCargo(player: PlayerState): readonly CargoItem[] {
  return player.fleet.flatMap((v) => v.cargo)
}

/** Net worth as the rules score it at the end: cash plus what the holds hold. */
export function netWorth(player: PlayerState): Money {
  return player.cash + cargoValue(player)
}
