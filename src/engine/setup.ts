import { erweitertFuer, type EngineContext } from './context'
import type { GameAction } from './actions'
import type { GameState, JoinPolicy } from './state'
import type {
  AngebotMode,
  GoodId,
  KonjunkturMode,
  PreisMode,
  Sicht,
  TravelMode,
} from './types'
import type { Gender } from './persona'
import { regelnFuer } from './regeln'
import { seedFrom, shuffle, type RngState } from './rng'
import { rollExports } from './market'

export interface NewGameOptions {
  /** Any string; the same seed and the same actions give the same game. */
  readonly seed?: string
  /** The rules allow a shorter game, "z. B. nur 30 statt 50". */
  readonly totalRounds?: number
  /** Overrides the 500.000 the Exportbank normally credits. */
  readonly startingCapital?: number
  /** Whether latecomers may still take a ship out once play has begun. */
  readonly joinPolicy?: JoinPolicy
  readonly travel?: TravelMode
  /** Real minutes per pip of sea lane; only meaningful in real-time play. */
  readonly minutesPerPip?: number
  /** Real hours the season lasts; only meaningful in real-time play. */
  readonly durationHours?: number
  readonly sicht?: Sicht
  /**
   * Vessels one house may run at once. The printed game says one; a variant
   * that wants a fleet has to ask for it.
   */
  readonly maxFleetSize?: number
  /** 'zufaellig' rolls which goods each harbour ships from the seed. */
  readonly angebot?: AngebotMode
  /** 'entfernung' pays more for a good the further it is from its source. */
  readonly preise?: PreisMode
  /** 'erweitert' adds storms, regional booms and pirates to the deck. */
  readonly konjunktur?: KonjunkturMode
  /**
   * Which edition of the rules. Absent means a table opened before the field
   * existed, which is edition 1 — see `REGELSTAND`. Never defaulted to the
   * current edition: that is precisely the bug this field exists to stop.
   */
  readonly regeln?: number
  /** Frachtaufträge on offer in harbour. Real-time play only. */
  readonly auftraege?: boolean
}

/**
 * Every term a table is opened with, named once.
 *
 * The mapped type is the point: a new field on `NewGameOptions` does not
 * compile until it is listed here, and so cannot be left out of `termsOf`.
 */
const TERMS: { readonly [K in keyof NewGameOptions]-?: true } = {
  seed: true,
  totalRounds: true,
  startingCapital: true,
  joinPolicy: true,
  travel: true,
  minutesPerPip: true,
  durationHours: true,
  sicht: true,
  maxFleetSize: true,
  angebot: true,
  preise: true,
  konjunktur: true,
  regeln: true,
  auftraege: true,
}

/**
 * The terms out of whatever record a table is kept in — the server's meta,
 * the copy a client is welcomed with, a save file.
 *
 * Every device that folds a log has to open the table exactly as the server
 * did, or the same actions play out to a different game. Each caller used to
 * copy the fields across by hand, and the client copied all but `regeln`: it
 * replayed every edition-2 table under edition 1's weather, and showed ships
 * in harbours the server had them sailing past. So there is one place now.
 */
export function termsOf(record: NewGameOptions): NewGameOptions {
  const terms: Record<string, unknown> = {}
  for (const key of Object.keys(TERMS) as (keyof NewGameOptions)[]) {
    if (record[key] !== undefined && record[key] !== null) terms[key] = record[key]
  }
  return terms as NewGameOptions
}

/**
 * Open an empty table.
 *
 * No players yet: everyone, the host included, arrives through a `join`
 * action. That is what lets a whole game be described by `{seed, actions}` —
 * which in turn makes saving, replaying and networked play one problem
 * instead of three.
 */
export function createGame(ctx: EngineContext, options: NewGameOptions = {}): GameState {
  // A table opened before this field existed is edition 1 and stays there.
  const stand = regelnFuer(options.regeln ?? 1)
  const config = {
    ...ctx.pack.config,
    regeln: stand.regeln,
    weatherAtSeaOnly: stand.weatherAtSeaOnly,
    weatherCatchPercent: stand.weatherCatchPercent,
    loadRiskPercentPerLot: stand.loadRiskPercentPerLot,
    turnInPort: stand.turnInPort,
    manyOrders: stand.manyOrders,
    openBoardSize: stand.openBoardSize,
    autoDeliver: stand.autoDeliver,
    ...(options.totalRounds ? { totalRounds: options.totalRounds } : {}),
    ...(options.startingCapital ? { startingCapital: options.startingCapital } : {}),
    ...(options.travel ? { travel: options.travel } : {}),
    ...(options.sicht ? { sicht: options.sicht } : {}),
    ...(options.maxFleetSize ? { maxFleetSize: options.maxFleetSize } : {}),
    ...(options.angebot ? { angebot: options.angebot } : {}),
    ...(options.preise ? { preise: options.preise } : {}),
    ...(options.konjunktur ? { konjunkturMode: options.konjunktur } : {}),
    ...(options.auftraege ? { auftraege: true } : {}),
    realtime: {
      ...ctx.pack.config.realtime,
      ...(options.minutesPerPip ? { minutesPerPip: options.minutesPerPip } : {}),
      ...(options.durationHours ? { durationHours: options.durationHours } : {}),
    },
  }

  let rng: RngState = seedFrom(options.seed ?? `partie:${Date.now()}`)

  const [ports, rngAfterPorts] = shuffle(ctx.pack.map.startPorts, rng)
  rng = rngAfterPorts
  // Which deck is on the table is a rule of this game, not of the pack —
  // and which edition of that deck is a rule of the day it was opened. Both
  // arrays are the same length and in the same order, so the same seed deals
  // the same permutation either way.
  const erweitert = erweitertFuer(ctx, stand.regeln)
  const cards =
    config.konjunkturMode === 'erweitert'
      ? (erweitert ?? ctx.pack.konjunktur)
      : ctx.pack.konjunktur
  const [deck, rngAfterDeck] = shuffle(
    cards.map((c) => c.id),
    rng,
  )
  rng = rngAfterDeck

  // Rolled here rather than looked up later, so the trade routes are decided
  // by the seed and travel with the game like everything else.
  let exports: Record<string, GoodId[]> | null = null
  if (config.angebot === 'zufaellig') {
    const [rolled, rngAfterExports] = rollExports(ctx, rng)
    exports = rolled
    rng = rngAfterExports
  }

  const bankStock: Record<number, number> = {}
  for (const g of ctx.pack.goods) bankStock[g.id] = config.cardCopiesPerGood

  return {
    packId: ctx.pack.id,
    config,
    rng,
    joinPolicy: options.joinPolicy ?? 'nur-zu-beginn',
    startPortPool: ports,
    hostId: null,
    round: 1,
    startPlayerIndex: 0,
    activeIndex: 0,
    phase: 'lobby',
    players: [],
    exports,
    weather: [],
    closures: [],
    bankStock,
    deck,
    pendingCard: null,
    saleModifierPercent: 0,
    mustSellForeign: false,
    movement: null,
    now: 0,
    startedAt: 0,
    endsAt: 0,
    marketCardId: null,
    marketSince: 0,
    marketSettled: [],
    pigeons: [],
    seq: 0,
  }
}

/**
 * A place at the table. A bare string is a name and nothing more, which is
 * the zero-friction path; the object form carries a chosen gender.
 */
export type Seat = string | { readonly name: string; readonly gender?: Gender }

/**
 * The opening moves for a table that is filled and started in one go, which
 * is every local game.
 */
export function openingActions(seats: readonly Seat[]): GameAction[] {
  return [
    ...seats.map((seat, i) => {
      const { name, gender } = typeof seat === 'string' ? { name: seat, gender: undefined } : seat
      return {
        type: 'join' as const,
        playerId: `p${i + 1}`,
        name: name.trim() || `Haus ${i + 1}`,
        ...(gender ? { gender } : {}),
      }
    }),
    { type: 'start' as const },
  ]
}
