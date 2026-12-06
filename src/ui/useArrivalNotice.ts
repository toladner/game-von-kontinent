import { useEffect, useRef } from 'react'
import { currentLocale } from '@app/locale'
import { t } from '@i18n'
import { named } from '@i18n/locale'
import { lookingAway, notify, notifyState } from '@app/notify'
import { portAt, voyageEndsAt } from '@engine/selectors'
import { useGame } from '@app/store'
import { flagship, type GameState, type PlayerState } from '@engine/state'
import type { EngineContext } from '@engine/context'

/**
 * Say something when the ship makes port, and when the season closes.
 *
 * Driven by a timer rather than by watching events go past, because the
 * arrival time is known exactly the moment a course is set: the clock is
 * deterministic, so there is nothing to wait and see about. A timer also
 * still fires in a backgrounded tab, where the websocket may well have been
 * put to sleep and no event would arrive at all.
 *
 * But the timer only knows when she was due, not that she came in. Weather
 * is drawn on the server, and a storm that holds her up reaches a page whose
 * line went to sleep in the background not at all — so a notice sent on the
 * timer alone once told a house its ship had made Rio while she was still
 * at sea. The timer now only says the arrival is due: the notice waits until
 * the table confirms her alongside, and if no word comes the line is asked
 * again. A delay moves the timer along with her.
 *
 * Nothing is said while the player is watching — a notification for something
 * happening on screen in front of them is noise. And each piece of news
 * carries a tag, so the ship arriving is one notification however many times
 * a re-render notices it. The Partieserver sends the same tags for the same
 * two events (`server/index.ts`, `announce`), which is what keeps a push and
 * a timer that both fire from becoming two notices about one ship.
 */
export function useArrivalNotice(
  ctx: EngineContext,
  state: GameState,
  player: PlayerState,
  enabled: boolean,
  /** How to ask the table again when the arrival is due and unconfirmed. */
  askAgain: () => void = () => useGame.getState().refresh(),
): void {
  const ship = flagship(player)
  const voyage = ship.voyage
  const destination = voyage?.destination ?? null
  const eta = voyage ? voyageEndsAt(ctx, state, ship) : null
  /** Where she lies alongside, once the table says so. */
  const berthed = voyage ? null : (portAt(ctx, ship.nodeId) ?? null)

  /** The harbour whose arrival came due and is still waiting for word. */
  const awaiting = useRef<string | null>(null)
  const latest = useRef({ askAgain, berthed })
  latest.current = { askAgain, berthed }

  useEffect(() => {
    if (!enabled || eta === null || destination === null) return
    // A new course is a new arrival to wait for; the old one is moot.
    if (awaiting.current !== destination) awaiting.current = null
    const wait = eta - Date.now()
    // Already overdue: the arrival happened while the page was away, and the
    // state will show it. Nothing to announce after the fact.
    if (wait <= 0) return

    let nudge: ReturnType<typeof setTimeout> | null = null
    const timer = setTimeout(() => {
      awaiting.current = destination
      // The server's own tick lands a moment after the arrival; only if it
      // does not is the line suspect.
      nudge = setTimeout(() => {
        if (awaiting.current === destination && latest.current.berthed !== destination) {
          latest.current.askAgain()
        }
      }, CONFIRM_MS)
    }, wait)

    return () => {
      clearTimeout(timer)
      if (nudge) clearTimeout(nudge)
    }
  }, [enabled, eta, destination])

  useEffect(() => {
    if (!enabled || berthed === null || awaiting.current !== berthed) return
    awaiting.current = null
    if (!lookingAway()) return
    const locale = currentLocale()
    const port = ctx.portsById.get(berthed)
    void notify(
      t(locale, 'notify.arrived.title'),
      t(locale, 'notify.arrived.body', {
        port: port ? named(port)[locale] : t(locale, 'notify.arrived.somewhere'),
      }),
      `ankunft:${berthed}`,
    )
  }, [enabled, berthed, ctx])

  // The season closing is the other thing worth waking someone for: after it
  // there is nothing left to do but read the Schlußabrechnung.
  const endsAt = state.endsAt
  const realtime = state.config.travel === 'echtzeit'
  useEffect(() => {
    if (!enabled || !realtime || endsAt <= 0) return
    const wait = endsAt - Date.now()
    if (wait <= 0) return
    const timer = setTimeout(() => {
      if (!lookingAway()) return
      const locale = currentLocale()
      void notify(
        t(locale, 'notify.seasonOver.title'),
        t(locale, 'notify.seasonOver.body'),
        'saison-ende',
      )
    }, wait)
    return () => clearTimeout(timer)
  }, [enabled, realtime, endsAt])
}

/** How long the table may take to report an arrival before the line is asked again. */
const CONFIRM_MS = 15_000

/** Whether notices can be shown at all right now. */
export function noticesReady(): boolean {
  return notifyState() === 'granted'
}
