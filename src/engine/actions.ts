import type { Message } from '../i18n'
import type { Localized } from '../i18n/locale'
import type { GoodId, Money, NodeId, PortId } from './types'
import type { Gender } from './persona'

/**
 * Everything a player can do, as plain serialisable data.
 *
 * A game is its seed plus this list of actions. Saving is writing the list
 * out; replay is folding it again; a networked game later is shipping these
 * over a wire instead of calling the reducer directly.
 */
export type GameAction =
  /**
   * Taking a ship out. This is an action rather than a setup parameter so a
   * latecomer is simply another entry in the log - the same mechanism that
   * makes replay, saving and network sync work.
   */
  | {
      readonly type: 'join'
      readonly playerId: string
      readonly name: string
      /** Omitted means "whatever the name rolls" — see makePersona. */
      readonly gender?: Gender
    }
  /**
   * A house picks another seal before the ships sail. Seats are dealt a free
   * colour in join order; this only trades it for another one nobody wears.
   */
  | { readonly type: 'chooseColor'; readonly colorIndex: number; readonly by?: string }
  /** The host opens the season. */
  | { readonly type: 'start' }
  /**
   * The host takes the table onto a later edition of the rules, from here on.
   *
   * The one way to change a rule mid-season without changing the season. A
   * table's Regelstand is otherwise fixed when it is opened, because the
   * server keeps no state but the log and a rule that changes retroactively
   * rewrites what has already happened. But an action *has a place in the
   * log*: everything before it folds under the old rules and everything after
   * it under the new, which is exactly the thing a merchant means by "from
   * now on".
   *
   * Forwards only. Going back would be the retroactive change again, wearing
   * a different hat.
   */
  | { readonly type: 'adoptRules'; readonly regeln: number }
  /** Frachtaufträge from this moment on, on a table opened without them. */
  | { readonly type: 'enableAuftraege' }
  | { readonly type: 'roll' }
  | { readonly type: 'step'; readonly to: NodeId }
  | { readonly type: 'drawKonjunktur' }
  | { readonly type: 'buy'; readonly goodId: GoodId; readonly by?: string }
  /** Take up the freight order on offer here, and load a lot for it. */
  | { readonly type: 'acceptAuftrag'; readonly by?: string }
  /**
   * Turn the order on offer down, which is free, or give up one taken, which
   * is not. Without an id: the offer, else the order due soonest.
   */
  | { readonly type: 'declineAuftrag'; readonly id?: string; readonly by?: string }
  /**
   * Hand a lot over at an order's destination, and be paid for it. Without
   * an id: the order bound for this harbour.
   */
  | { readonly type: 'deliverAuftrag'; readonly id?: string; readonly by?: string }
  | { readonly type: 'sell'; readonly uid: string; readonly by?: string }
  | { readonly type: 'endTurn' }
  /**
   * Real-time play: lay in a course for a harbour and let the ship run.
   * The voyage takes real minutes; nobody has to sit and watch it.
   */
  | {
      readonly type: 'setCourse'
      readonly to: PortId
      /** Which vessel. Defaults to the one the merchant is aboard. */
      readonly vehicleId?: string
      readonly by?: string
    }
  /** Order a vessel from the yard. It is delivered to the harbour you stand in. */
  | { readonly type: 'buyVehicle'; readonly kindId: string; readonly by?: string }
  /** Step across to another of your vessels lying in the same harbour. */
  | { readonly type: 'boardVehicle'; readonly vehicleId: string; readonly by?: string }
  /**
   * Release a bird with an order for a distant captain.
   *
   * It flies to where you *believe* the ship to be. You are never told whether
   * it got there; the only evidence is the ship moving, which you also cannot
   * see unless you go and look.
   */
  | {
      readonly type: 'sendPigeon'
      readonly vehicleId: string
      /**
       * The harbour the letter is addressed to. You choose it, and you may be
       * wrong: if she is not there, nobody reads it and nobody tells you.
       */
      readonly toPort: PortId
      readonly destination: PortId
      /** Where the captain should answer, if you want an answer at all. */
      readonly replyTo?: PortId | null
      readonly by?: string
    }
  /** Call at the post office of the harbour you are standing in. */
  | { readonly type: 'collectMail'; readonly by?: string }
  /** The player's own notes; the game remembers nothing for them. */
  | { readonly type: 'writeNote'; readonly text: string; readonly by?: string }
  /**
   * A line of text from one house to the whole table.
   *
   * It is an action rather than a chat channel bolted on beside the game for
   * the same reason a join is: the log is the only thing every device agrees
   * about. A message in it arrives everywhere, survives a reload, and reads
   * back in its right place among the day's news.
   *
   * It always names its sender — unlike a move, it waits for no turn, so
   * there is no turn to infer the sender from.
   */
  | { readonly type: 'telegramm'; readonly text: string; readonly by?: string }
  /**
   * The world clock, carried as data so the reducer never reads it itself.
   * Only this action moves time, which is what keeps replays exact.
   */
  | { readonly type: 'tick'; readonly at: number }

/**
 * What happened, for the log, the animations and the harbour chatter.
 * Events are produced by the reducer; they never feed back into it.
 */
export type GameEvent =
  | {
      readonly type: 'playerJoined'
      readonly playerId: string
      readonly name: string
      readonly portId: PortId
      readonly midGame: boolean
    }
  | { readonly type: 'gameStarted' }
  /** The table has taken up a later edition of the rules; the log says when. */
  | { readonly type: 'rulesAdopted'; readonly regeln: number }
  | { readonly type: 'auftraegeEnabled' }
  | {
      readonly type: 'setSail'
      readonly playerId: string
      readonly to: PortId
      readonly arrivesAt: number
    }
  | { readonly type: 'marketTurned'; readonly cardId: string }
  /** The market was asked and had nothing to say; `cardId` is what lapsed. */
  | { readonly type: 'marketCalm'; readonly cardId: string }
  | {
      readonly type: 'vehicleBought'
      readonly playerId: string
      readonly vehicleId: string
      readonly name: string
      readonly price: Money
    }
  | { readonly type: 'boarded'; readonly playerId: string; readonly vehicleId: string }
  | {
      readonly type: 'pigeonSent'
      readonly playerId: string
      readonly toNode: PortId
      readonly kind: 'befehl' | 'bericht'
    }
  | { readonly type: 'mailCollected'; readonly playerId: string; readonly count: number }
  | { readonly type: 'rolled'; readonly playerId: string; readonly value: number }
  | { readonly type: 'moved'; readonly playerId: string; readonly to: NodeId }
  | { readonly type: 'arrived'; readonly playerId: string; readonly portId: PortId }
  | { readonly type: 'stoppedAtSea'; readonly playerId: string }
  | {
      readonly type: 'collision'
      readonly playerId: string
      readonly victimId: string
      readonly damages: Money
    }
  | {
      readonly type: 'bought'
      readonly playerId: string
      readonly goodId: GoodId
      readonly price: Money
    }
  | {
      readonly type: 'sold'
      readonly playerId: string
      readonly goodId: GoodId
      readonly price: Money
      readonly profit: Money
      readonly kind: 'markt' | 'ueberfluss' | 'notverkauf' | 'schluss'
    }
  | { readonly type: 'cardDrawn'; readonly playerId: string; readonly cardId: string }
  | {
      readonly type: 'paid'
      readonly playerId: string
      readonly amount: Money
      readonly reason: 'steuer' | 'versicherung' | 'hafengebuehr' | 'entladegeld' | 'schaden' | 'vertragsstrafe'
    }
  | {
      readonly type: 'received'
      readonly playerId: string
      readonly amount: Money
      readonly reason: 'telegramm' | 'schaden'
    }
  | { readonly type: 'levySkipped'; readonly playerId: string; readonly levy: string }
  /** Erweiterte Konjunktur: cargo over the side, to a storm or to pirates. */
  | {
      readonly type: 'cargoLost'
      readonly playerId: string
      readonly goodId: GoodId
      readonly value: Money
      /** Headline of the card that did it, so the news can name the cause. */
      readonly reason: Localized<string>
    }
  /** Erweiterte Konjunktur: cargo spoiled by weather but still in the hold. */
  | {
      readonly type: 'cargoDamaged'
      readonly playerId: string
      readonly goodId: GoodId
      readonly reason: Localized<string>
    }
  /** A shipper on this quay has a freight order for the house. */
  | {
      readonly type: 'auftragAngeboten'
      readonly playerId: string
      readonly goodId: GoodId
      readonly to: PortId
      readonly premium: Money
    }
  | {
      readonly type: 'auftragAngenommen'
      readonly playerId: string
      readonly goodId: GoodId
      readonly to: PortId
      readonly price: Money
      /** Taken off the open board: everybody else's chance at it is gone. */
      readonly offen?: boolean
      /** Where the open board's notice hung. */
      readonly from?: PortId
    }
  /** Edition 4: a shipper chalks an order up for whoever gets there first. */
  | {
      readonly type: 'auftragAusgeschrieben'
      readonly auftragId: string
      readonly from: PortId
      readonly to: PortId
      readonly goodId: GoodId
      readonly premium: Money
    }
  /** Nobody came for it in time, and the notice came down. */
  | {
      readonly type: 'auftragZurueckgezogen'
      readonly from: PortId
      readonly to: PortId
      readonly goodId: GoodId
    }
  | {
      readonly type: 'auftragErfuellt'
      readonly playerId: string
      readonly goodId: GoodId
      readonly to: PortId
      readonly premium: Money
      /** What the lot itself fetched at the market there. */
      readonly price: Money
      /** The lot handed over had met the weather, and the premium was cut. */
      readonly damaged: boolean
      /**
       * Edition 8: taken by the consignee without the merchant — at the
       * deadline, or at the season's close.
       */
      readonly automatisch?: 'frist' | 'schluss'
    }
  /** The hour passed with the order undelivered, or the house gave it up. */
  | {
      readonly type: 'auftragVerfallen'
      readonly playerId: string
      readonly goodId: GoodId
      readonly to: PortId
      /** Given up by the house rather than run out of time. */
      readonly aufgegeben: boolean
      /** The Konventionalstrafe charged for it. */
      readonly penalty: Money
    }
  /** Erweiterte Konjunktur: weather that cost time rather than goods. */
  | {
      readonly type: 'heldUp'
      readonly playerId: string
      readonly minutes: number
      readonly reason: Localized<string>
    }
  /** Erweiterte Konjunktur: weather that gave time back. */
  | {
      readonly type: 'spedUp'
      readonly playerId: string
      /** Gained in real time; in round play, a round no longer to be sat out. */
      readonly minutes: number
      readonly reason: Localized<string>
    }
  /** Erweiterte Konjunktur: a harbour shut its Kontor, or opened it again. */
  | {
      readonly type: 'portClosed'
      readonly portId: PortId
      readonly title: Localized<string>
    }
  | { readonly type: 'portReopened'; readonly portId: PortId }
  /** Erweiterte Konjunktur: price weather settled over a continent. */
  | {
      readonly type: 'weatherSet'
      readonly continent: string
      readonly percent: number
      readonly title: Localized<string>
    }
  | { readonly type: 'turnEnded'; readonly playerId: string }
  | { readonly type: 'roundStarted'; readonly round: number; readonly red: boolean }
  | { readonly type: 'gameOver' }
  | { readonly type: 'telegramm'; readonly playerId: string; readonly text: string }
  | { readonly type: 'colorChosen'; readonly playerId: string; readonly colorIndex: number }
  /**
   * Why an order was refused — as a key and its variables, not a sentence.
   *
   * At a table played across several devices the refusal is composed on
   * whichever machine holds the game and read on another, and those two need
   * not have the app set to the same language. A key survives the crossing;
   * a sentence would arrive in somebody else's.
   */
  | { readonly type: 'rejected'; readonly reason: Message }

export interface ActionResult {
  readonly state: import('./state').GameState
  readonly events: readonly GameEvent[]
}
