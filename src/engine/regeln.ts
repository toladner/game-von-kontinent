/**
 * Der Regelstand: which edition of the rules a table sat down to.
 *
 * This game keeps no state. A table is its seed and its list of actions, and
 * the server finds out where every ship is by folding that list again from
 * the beginning — on every deploy, and every time a Durable Object wakes.
 * That is what makes saving, replay and networked play one problem instead of
 * three, and it has one sharp edge: change what a rule does and you have not
 * changed the game from here on, you have changed what already happened.
 *
 * It is not a hypothetical. Heavy weather was rebalanced while a seven-day
 * season was five days in, and six houses came back to books that had been
 * rewritten overnight — cargo that went over the side on the Tuesday was back
 * in the hold, and every sale that followed it had happened to a different
 * ship. The news each player had already read still said the old thing,
 * because that is client-side history; only the truth underneath had moved.
 *
 * So a table records the edition it was opened under and goes on playing it.
 * `GameMeta.regeln` is optional for the same reason `angebot` and `preise`
 * are: absent means a table from before the field existed, which is to say
 * edition 1. New tables are opened at `REGELSTAND`.
 *
 * Adding an edition means:
 *   - bump `REGELSTAND`;
 *   - give the rule a field below rather than reading the version number at
 *     the point of use, so the reducer asks what the rule *is* and not which
 *     year it came from;
 *   - state it for the older editions in `regelnFuer`;
 *   - and if a *card* changed, keep the old one — see
 *     `KONJUNKTUR_ERWEITERT_VOR_REFORM`.
 *
 * 1 — the game as first published.
 * 2 — heavy weather thinned out. Cargo is at risk at sea and safe in
 *     harbour; a gale finds some of the ships in it rather than every one;
 *     piracy went to the Strait of Malacca, where its card always said it
 *     was; water in the hold spoils rather than sinks; and the Taifunwarnung
 *     soaks and delays instead of sinking.
 * 3 — the same weather everywhere. Every continent is dealt the same seven
 *     regional cards at the same strength, where edition 2 caught a ship in
 *     East Asia two and three times as often as one anywhere else. And the
 *     weather can now be on a ship's side: a fair wind on every continent,
 *     and one on every sea. See `KONJUNKTUR_ERWEITERT`.
 * 4 — the open board: now and then a freight order for whoever gets there
 *     first. See `openBoardRoll`.
 * 5 — a full hold rides worse. Heavy weather rolls for every lot aboard
 *     rather than for the ship, and each lot's chance grows with how many
 *     are stowed beside it, so a hold filled all day and sailed through the
 *     night stands to lose a good deal more than a few lots carried far.
 *     The misfortunes that find one ship — fire, water in the hold — find
 *     the fuller ones first.
 * 6 — a ship may turn in harbour on a new course. A captain told at sea to
 *     make for a harbour behind him used to be routed only forwards, the
 *     long way round or not at all, because the planner would not sail the
 *     same water twice. Now he runs on to the next harbour, puts about there
 *     and comes back. Turning on the spot at sea stays barred.
 * 7 — orders in the plural. A house may hold as many freight orders as its
 *     hold will carry lots for, where it used to be offered nothing while it
 *     had one; and the open board may have two notices up at once, never in
 *     the same harbour.
 * 8 — the consignee comes down to the quay. A ship lying at an order's
 *     destination when its hour comes, with a lot of the good aboard, hands
 *     it over there and then, whether or not the merchant is awake to tap;
 *     and the season's close finds her there to the same effect. It used to
 *     wait at the quay, undelivered, for the merchant to come ashore.
 */
export const REGELSTAND = 8

/**
 * The most any one lot stands to suffer in a single gale, in a hundred,
 * however crammed the hold. Past it a bigger load costs only in proportion.
 */
export const LOAD_RISK_CAP_PERCENT = 50

/**
 * Each lot's chance in a hundred of being caught by a gale whose card prints
 * `printed`, aboard a ship carrying `lots`. Nought where the table rolls for
 * the ship instead.
 */
export function lotRiskPercent(perLot: number, lots: number, printed = 1): number {
  return Math.min(LOAD_RISK_CAP_PERCENT, printed * perLot * lots)
}

/** The rules an edition settles, as the reducer wants to ask them. */
export interface Regeln {
  /** Which edition this is, kept so a state can say what it is playing. */
  readonly regeln: number
  /** Whether cargo is at risk only at sea, or in harbour as well. */
  readonly weatherAtSeaOnly: boolean
  /**
   * Chance in a hundred that heavy weather finds a given ship. 100 is the
   * old certainty: every hull in the ocean, every time, which is not how
   * gales work and was most of why the extended deck felt like a tax.
   */
  readonly weatherCatchPercent: number
  /**
   * Chance in a hundred, per lot aboard, that heavy weather finds each lot.
   * Nought is the old way: the ship is rolled for, and if found loses the
   * number the card prints, however full she is.
   */
  readonly loadRiskPercentPerLot: number
  /**
   * Whether a course may put about in a harbour along the way and come back
   * over water already crossed. False is the old planner, which never sailed
   * the same mark twice.
   */
  readonly turnInPort: boolean
  /**
   * Whether a house may hold more than one freight order at a time. False is
   * the old way: a house under contract is offered nothing until it is done.
   */
  readonly manyOrders: boolean
  /** How many notices the open board may have up at once. */
  readonly openBoardSize: number
  /**
   * Whether a ship lying at the destination at the deadline, or at the
   * season's close, hands the lot over by itself. False is the old way: it
   * waits for the merchant.
   */
  readonly autoDeliver: boolean
}

/**
 * Everything an edition decides, resolved from its number.
 *
 * Newest first, so the current rules read as the rules and the older ones as
 * the exceptions they are.
 */
export function regelnFuer(regeln: number): Regeln {
  // Measured with the edition 3 deck at a turn every forty minutes: a ship
  // at sea meets about one gale in twenty hours. Twelve lots through a night
  // then lose about two, where they used to lose a fifth of one; two or three
  // lots ride it out better than they did.
  if (regeln >= 8) return { ...regelnFuer(7), regeln: 8, autoDeliver: true }
  if (regeln >= 7) return { ...regelnFuer(6), regeln: 7, manyOrders: true, openBoardSize: 2 }
  if (regeln >= 6) return { ...regelnFuer(5), regeln: 6, turnInPort: true }
  if (regeln >= 5) return { ...regelnFuer(2), regeln: 5, loadRiskPercentPerLot: 3 }
  if (regeln >= 4) return { ...regelnFuer(2), regeln: 4 }
  if (regeln >= 3) return { ...regelnFuer(2), regeln: 3 }
  if (regeln >= 2) {
    return {
      regeln: 2,
      weatherAtSeaOnly: true,
      // Measured, not guessed. See the season harness in the commit that
      // introduced this: four houses that never let a ship rest were losing
      // 3.9 posten a day at 100, and about one a day at this.
      weatherCatchPercent: 40,
      loadRiskPercentPerLot: 0,
      turnInPort: false,
      manyOrders: false,
      openBoardSize: 1,
      autoDeliver: false,
    }
  }
  return {
    regeln: 1,
    weatherAtSeaOnly: false,
    weatherCatchPercent: 100,
    loadRiskPercentPerLot: 0,
    turnInPort: false,
    manyOrders: false,
    openBoardSize: 1,
    autoDeliver: false,
  }
}

/** What a content pack states, so a bare pack is at the current edition. */
export const AKTUELLE_REGELN: Regeln = {
  regeln: REGELSTAND,
  weatherAtSeaOnly: regelnFuer(REGELSTAND).weatherAtSeaOnly,
  weatherCatchPercent: regelnFuer(REGELSTAND).weatherCatchPercent,
  loadRiskPercentPerLot: regelnFuer(REGELSTAND).loadRiskPercentPerLot,
  turnInPort: regelnFuer(REGELSTAND).turnInPort,
  manyOrders: regelnFuer(REGELSTAND).manyOrders,
  openBoardSize: regelnFuer(REGELSTAND).openBoardSize,
  autoDeliver: regelnFuer(REGELSTAND).autoDeliver,
}
