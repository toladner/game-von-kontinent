import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import type { GameState, PlayerState } from '@engine/state'
import { flagship } from '@engine/state'
import { t as translate, type MsgKey } from '@i18n'
import { useGame } from '@app/store'
import { endTour, openHandbook, useHelp } from '@app/help'
import { currentLocale, useT } from '@app/locale'
import { Emph } from './Emph'
import { GuidePortrait, Stop } from './Guide'

/**
 * The tutorial: Kapitän Pottkieker walks a new merchant through one voyage.
 *
 * It plays the real game on a practice table rather than a film of one, so
 * every tap is the real tap and nothing learned has to be unlearned. The
 * Kapitän points — a gold ring round the control, found by its `data-tour`
 * name — and waits until the thing is done, then moves on. Steps that are
 * only to be read have a button; steps that are to be *done* do not, because
 * a button beside the instruction is the easiest way not to follow it.
 *
 * He never blocks the screen: the ring lets taps through, and the card sits
 * clear of whatever it points at. And the way out is always on it, saying
 * where it leads, because a player who came here from a game in progress has
 * to be able to see how to get back to it.
 */

interface World {
  readonly state: GameState
  readonly me: PlayerState
  readonly sheet: string | null
  readonly has: (selector: string) => boolean
  /** Set aside on entering a step, for its test of whether it is done. */
  readonly mark: Mark
}

interface Mark {
  uids: readonly string[]
  /** Calls made when the step began, to know a new harbour has been made. */
  calls?: number
}

interface Step {
  readonly text: MsgKey
  /** The `data-tour` name to ring, or a selector, or either chosen as things stand. */
  readonly target?: string | ((w: World) => string)
  /** Read, then Weiter. Otherwise the step is done by doing it. */
  readonly manual?: boolean
  readonly done?: (w: World) => boolean
  readonly skip?: (w: World) => boolean
  readonly enter?: (w: World) => void
}

const tab = (id: string) => `[data-tour="tab-${id}"][aria-selected="true"]`
// A shipper on the quay comes before the ledgers: from the third call one
// may be waiting there of his own accord, and he is ashore all the same.
const ashore = (w: World) =>
  w.sheet === 'port' &&
  (w.has('[data-tour="guide"]') || w.has('[role="tab"]') || w.has('[data-tour="offer-ask"]'))
const ownCargo = (me: PlayerState) => flagship(me).cargo.filter((c) => !c.auftrag)
const bought = (me: PlayerState) => (flagship(me).purchasesThisVisit ?? []).length
const sailing = (me: PlayerState) => !!flagship(me).voyage
const calls = (me: PlayerState) => flagship(me).portCalls ?? 0
const ordersInHand = (me: PlayerState) => (me.auftraege ?? []).length
const order = (me: PlayerState) => (me.auftraege ?? [])[0]
const boundFor = (me: PlayerState) => {
  const o = order(me)
  return !!o && flagship(me).voyage?.destination === o.to
}
/** Whether a lot of the order's good is aboard to hand over. */
const orderLotAboard = (me: PlayerState) => {
  const o = order(me)
  return !!o && flagship(me).cargo.some((c) => c.goodId === o.goodId)
}
// The first card still to be had, not the list: a ring round the whole list
// is a ring round the whole sheet, and points at nothing. Once a good is
// bought its card goes dead, and the ring moves on to the next one.
const firstOffer = '[data-tour="offers"] button:not([disabled])'
const firstLot = '[data-tour="cargo"] > *'
/** The tab first, then what is on it. */
const onTab = (id: string, then: string) => (w: World) => (w.has(tab(id)) ? then : `tab-${id}`)

/**
 * Konsul Krösus puts a wire on the line. Once only: the step may be entered
 * again after a remount, and a rival who repeats himself is no rival.
 */
function rivalWires(key: MsgKey): void {
  const game = useGame.getState()
  const rival = game.state?.players[1]
  if (!rival) return
  const text = translate(currentLocale(), key)
  if (game.log.some((l) => l.kind === 'telegramm' && l.text === text)) return
  game.dispatch({ type: 'telegramm', text, by: rival.id })
}

/** Whether the learner has handed a telegram in. */
const wired = (me: PlayerState) =>
  useGame.getState().log.some((l) => l.kind === 'telegramm' && l.cause === me.id)

/**
 * One voyage in three legs, each asking a little more than the last.
 *
 * Out of the home port with two goods; at the first harbour sell one and load
 * two more; and only at the second does a shipper come with a freight order,
 * by which time buying and selling are no longer the new thing on the screen.
 * The looking about — the counting house, the season, the news, the chart —
 * is done at sea, where there is nothing else to do.
 */
export const STEPS: readonly Step[] = [
  { text: 'tour.s.welcome', manual: true },
  { text: 'tour.s.harbour', target: 'harbour', done: (w) => w.sheet === 'port' },
  { text: 'tour.s.ashore', target: 'ashore', done: ashore },
  { text: 'tour.s.guide', target: 'guide', manual: true },
  // The round every harbour is walked in, before the first step of it.
  { text: 'tour.s.tabs', target: '[role="tablist"]', manual: true },
  {
    text: 'tour.s.buyTab',
    target: 'tab-kaufen',
    done: (w) => w.has(tab('kaufen')) || bought(w.me) > 0,
  },
  { text: 'tour.s.buy', target: onTab('kaufen', firstOffer), done: (w) => bought(w.me) >= 2 },
  {
    text: 'tour.s.whereTab',
    target: 'tab-wohin',
    done: (w) => w.has(tab('wohin')) || sailing(w.me),
  },
  // Read before choosing: the harbours are not all alike.
  {
    text: 'tour.s.compare',
    target: onTab('wohin', '[data-tour="report"] > li:first-child'),
    manual: true,
    skip: (w) => sailing(w.me),
  },
  { text: 'tour.s.course', target: onTab('wohin', 'report-course'), done: (w) => sailing(w.me) },
  { text: 'tour.s.underway', target: 'voyage', manual: true },
  { text: 'tour.s.house', target: 'house', done: (w) => w.sheet === 'kontor' },
  { text: 'tour.s.kontor', manual: true },
  {
    text: 'tour.s.season',
    target: 'season',
    done: (w) => w.sheet === 'runde',
    // The exchange speaks as the season is opened, so the sheet and the ±%
    // beside it have something to say: a silent market teaches nothing.
    enter: () => {
      useGame.getState().stageMarket()
    },
  },
  { text: 'tour.s.seasonSheet', target: 'market', manual: true },
  {
    text: 'tour.s.news',
    target: 'news',
    // The rival wires first, so the paper has something to open on and the
    // red count on the strip has something to count.
    enter: () => rivalWires('tour.rival.wire'),
    done: (w) => w.sheet === 'nachrichten',
  },
  { text: 'tour.s.reply', target: 'telegram', done: (w) => wired(w.me) },
  {
    text: 'tour.s.replied',
    manual: true,
    enter: () => rivalWires('tour.rival.answer'),
  },
  {
    text: 'tour.s.arrive',
    target: 'voyage',
    // The home port is call one; making the next is call two.
    done: (w) => !sailing(w.me) && calls(w.me) >= 2,
  },
  {
    text: 'tour.s.harbour2',
    target: 'harbour',
    done: (w) => w.sheet === 'port',
    enter: (w) => {
      w.mark.uids = ownCargo(w.me).map((c) => c.uid)
    },
  },
  { text: 'tour.s.ashore', target: 'ashore', done: ashore },
  {
    text: 'tour.s.sell',
    target: firstLot,
    done: (w) => {
      const aboard = new Set(ownCargo(w.me).map((c) => c.uid))
      return w.mark.uids.some((uid) => !aboard.has(uid))
    },
    skip: (w) => w.mark.uids.length === 0,
  },
  { text: 'tour.s.buy2', target: onTab('kaufen', firstOffer), done: (w) => bought(w.me) >= 2 },
  { text: 'tour.s.course2', target: onTab('wohin', 'report-course'), done: (w) => sailing(w.me) },
  { text: 'tour.s.map', done: (w) => w.sheet === 'vorschau' },
  // Read, not pressed: the course stands, so nothing on the card is rung.
  { text: 'tour.s.preview', manual: true },
  {
    text: 'tour.s.arrive2',
    target: 'voyage',
    done: (w) => !sailing(w.me) && calls(w.me) >= 3,
  },
  { text: 'tour.s.harbour2', target: 'harbour', done: (w) => w.sheet === 'port' },
  { text: 'tour.s.ashore', target: 'ashore', done: ashore },
  {
    text: 'tour.s.offer',
    target: 'offer-ask',
    manual: true,
    // The quay is asked outright: on a real table a shipper turns up on one
    // call in four, from the third, and the lesson cannot wait for that.
    enter: () => {
      useGame.getState().stageOffer()
    },
    skip: (w) => !w.me.auftrag,
  },
  // The slip read line by line before it is signed: what it pays, what it
  // costs, and by when — the three things a merchant is agreeing to.
  { text: 'tour.s.offerWin', target: 'offer-slip', manual: true, skip: (w) => !w.me.auftrag },
  { text: 'tour.s.offerLose', target: 'offer-terms', manual: true, skip: (w) => !w.me.auftrag },
  { text: 'tour.s.offerMap', target: 'offer-map', manual: true, skip: (w) => !w.me.auftrag },
  {
    text: 'tour.s.accept',
    target: 'offer-accept',
    done: (w) => !w.me.auftrag,
    skip: (w) => !w.me.auftrag && ordersInHand(w.me) === 0,
  },
  {
    text: 'tour.s.orderLot',
    target: onTab('verkaufen', 'order-lot'),
    manual: true,
    skip: (w) => ordersInHand(w.me) === 0,
  },
  {
    text: 'tour.s.orders',
    target: 'orders',
    done: (w) => w.sheet === 'auftrag',
    skip: (w) => ordersInHand(w.me) === 0,
  },
  { text: 'tour.s.orderSheet', manual: true, skip: (w) => ordersInHand(w.me) === 0 },
  // And then delivered: the order seen through to the premium, by the way
  // a merchant would go about it — from the order to its destination.
  {
    text: 'tour.s.deliverSee',
    target: 'order-destination',
    done: (w) => w.sheet === 'vorschau',
    skip: (w) => !orderLotAboard(w.me) || boundFor(w.me),
  },
  {
    text: 'tour.s.deliverCourse',
    target: 'preview-course',
    done: (w) => boundFor(w.me),
    skip: (w) => !orderLotAboard(w.me),
  },
  {
    text: 'tour.s.deliverSail',
    target: 'voyage',
    enter: (w) => {
      w.mark.calls = calls(w.me)
    },
    done: (w) => !sailing(w.me) && calls(w.me) > (w.mark.calls ?? 0),
    skip: (w) => !boundFor(w.me) && sailing(w.me),
  },
  {
    text: 'tour.s.harbour2',
    target: 'harbour',
    done: (w) => w.sheet === 'port',
    skip: (w) => !orderLotAboard(w.me),
  },
  {
    text: 'tour.s.ashore',
    target: 'ashore',
    done: (w) => w.has('[data-tour="order-deliver"]') || ashore(w),
    skip: (w) => !orderLotAboard(w.me),
  },
  {
    text: 'tour.s.deliver',
    target: 'order-deliver',
    done: (w) => ordersInHand(w.me) === 0,
    skip: (w) => !orderLotAboard(w.me),
  },
  { text: 'tour.s.settings', target: 'settings', done: (w) => w.sheet === 'einstellungen' },
  { text: 'tour.s.settingsSheet', target: 'tour-settings', manual: true },
  // Last, the two things that make a game on a clock bearable: the ship as
  // an app of its own, and a word from her when she makes port. Each only
  // where this device shows its card — installed already, or a browser that
  // cannot, and there is nothing to point at.
  {
    text: 'tour.s.install',
    target: 'install',
    manual: true,
    skip: (w) => w.sheet === 'einstellungen' && !w.has('[data-tour="install"]'),
  },
  {
    text: 'tour.s.notify',
    target: 'notify',
    manual: true,
    skip: (w) => w.sheet === 'einstellungen' && !w.has('[data-tour="notify"]'),
  },
  { text: 'tour.s.done' },
]

function selectorOf(target: string): string {
  return /^[a-z-]+$/.test(target) ? `[data-tour="${target}"]` : target
}

/** Whether a tap at the middle of the element would reach it. */
function covers(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  // Looked for at several points, not the middle alone: a tall slip whose
  // middle lies under a sheet's button bar is still plainly there to read.
  // Asking only the middle, the card moving over that bar made the slip
  // count as seen, and moving off it as hidden, and so round again.
  //
  // The Kapitän's own card and tab are lifted out of the test altogether:
  // let them answer, and where the card happened to stand decided whether
  // the target was hidden, which moved the card, which changed the answer.
  const own = [...document.querySelectorAll<HTMLElement>('[data-tour-step], [data-tour-tab]')]
  for (const o of own) o.style.pointerEvents = 'none'
  try {
    const top = Math.max(r.top, 0)
    const bottom = Math.min(r.bottom, window.innerHeight)
    for (const fy of [0.15, 0.5, 0.85]) {
      for (const fx of [0.25, 0.75]) {
        const hit = document.elementFromPoint(r.left + r.width * fx, top + (bottom - top) * fy)
        // jsdom draws nothing and finds nothing; take it at its word there.
        if (hit === null || el.contains(hit)) return true
      }
    }
    return false
  } finally {
    for (const o of own) o.style.pointerEvents = ''
  }
}

/** The first matching element that is actually on screen. */
function visible(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

export function Tour() {
  const practice = useGame((s) => s.practice)
  const playing = useGame((s) => s.state !== null && s.state.phase !== 'lobby')
  if (!practice || !playing) return null
  return <Coach />
}

/**
 * Drag an island about by hand, kept inside the window.
 *
 * A press only becomes a drag once the finger has travelled a little, so a
 * tap on a button inside the handle is still a tap; and once it has, the
 * click that would end it is swallowed, so letting go over a button does not
 * press it. On a phone the islands are as wide as the screen, which leaves
 * them only up and down.
 */
function useDrag(box: RefObject<HTMLElement | null>) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const press = useRef<{ dx: number; dy: number; x: number; y: number; moving: boolean } | null>(null)
  const swallow = useRef(false)

  const clamp = (x: number, y: number) => {
    const w = box.current?.offsetWidth ?? 0
    const h = box.current?.offsetHeight ?? 0
    return {
      x: Math.min(Math.max(8, x), Math.max(8, window.innerWidth - w - 8)),
      y: Math.min(Math.max(8, y), Math.max(8, window.innerHeight - h - 8)),
    }
  }

  // A window made smaller keeps the island inside it.
  useEffect(() => {
    const fit = () => setPos((p) => (p ? clamp(p.x, p.y) : p))
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const r = box.current?.getBoundingClientRect()
      if (!r) return
      swallow.current = false
      press.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, moving: false }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const p = press.current
      if (!p) return
      if (!p.moving) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return
        p.moving = true
        // Captured only now: captured from the start, the click would land on
        // the handle and never reach the button that was tapped.
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      setPos(clamp(e.clientX - p.dx, e.clientY - p.dy))
    },
    onPointerUp: () => {
      // Only the click that follows this very release: a touch drag sends
      // none, and a flag left standing would eat the next honest tap.
      if (press.current?.moving) {
        swallow.current = true
        setTimeout(() => (swallow.current = false), 0)
      }
      press.current = null
    },
    onPointerCancel: () => {
      press.current = null
    },
    onClickCapture: (e: ReactMouseEvent<HTMLElement>) => {
      if (!swallow.current) return
      swallow.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }

  return {
    pos,
    handlers,
    dragging: () => press.current?.moving === true,
    reset: () => setPos(null),
  }
}

function Coach() {
  const { t } = useT()
  const step = useHelp((s) => s.step)
  const folded = useHelp((s) => s.folded)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const [below, setBelow] = useState(false)
  const [blocked, setBlocked] = useState(false)
  /** Whether the place the card was dragged to stands, or the ring lies beneath it. */
  const [placed, setPlaced] = useState(true)
  const card = useRef<HTMLDivElement>(null)
  const tab = useRef<HTMLDivElement>(null)
  const cardDrag = useDrag(card)
  const tabDrag = useDrag(tab)
  const pos = cardDrag.pos
  const mark = useRef<Mark>({ uids: [] })
  const entered = useRef(-1)
  const scrolled = useRef(-1)
  const centred = useRef(-1)
  const current = STEPS[Math.min(step, STEPS.length - 1)]!
  const last = step >= STEPS.length - 1

  // One heartbeat for everything: whether the step is done, and where the
  // thing it points at has got to — sheets slide and lists scroll under it.
  useEffect(() => {
    const beat = () => {
      const game = useGame.getState()
      const state = game.state
      if (!state) return
      const me = state.players.find((p) => p.id === game.localActing) ?? state.players[0]
      if (!me) return
      const world = (): World => {
        const s = useGame.getState().state ?? state
        return {
          state: s,
          me: s.players.find((p) => p.id === me.id) ?? me,
          sheet: useHelp.getState().sheet,
          has: (sel) => visible(sel) !== null,
          mark: mark.current,
        }
      }
      if (entered.current !== step) {
        entered.current = step
        current.enter?.(world())
      }
      const w = world()
      if (!last && (current.skip?.(w) || current.done?.(w))) {
        useHelp.setState({ step: step + 1 })
        return
      }
      const target = typeof current.target === 'function' ? current.target(w) : current.target
      const wanted = target ? visible(selectorOf(target)) : null
      // Asked for but not to be had: a sheet is over it, or it is not drawn
      // while one is open. The learner is told to put the sheet away, and
      // the ring goes round the ✕ that does it.
      // Hidden inside its own sheet, under the button bar at its foot: rolled
      // to the middle of the sheet, once, before anything else is said.
      if (wanted && !covers(wanted) && centred.current !== step) {
        centred.current = step
        scrolled.current = step
        wanted.scrollIntoView({ block: 'center' })
      }
      const blocked = target !== undefined && w.sheet !== null && (wanted === null || !covers(wanted))
      setBlocked(blocked)
      const el = blocked ? visible('[data-tour="sheet-close"]') : wanted
      if (el && scrolled.current !== step) {
        scrolled.current = step
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
      const r = el?.getBoundingClientRect() ?? null
      setRect((old) =>
        old && r && old.x === r.x && old.y === r.y && old.width === r.width && old.height === r.height
          ? old
          : r,
      )
    }
    beat()
    const id = setInterval(beat, 250)
    return () => clearInterval(id)
  }, [step, current, last])

  // On the far side of the screen from what is being pointed at, so the ring
  // and the thing inside it are never under the card. Nothing pointed at:
  // under the header, where it covers least.
  //
  // A place the learner dragged it to holds from step to step, until the
  // thing pointed at turns up beneath it: then it gives way for that step,
  // and comes back for the next. Never checked mid-drag, or the card would
  // jump out from under the finger.
  useLayoutEffect(() => {
    const box = card.current
    if (pos && box && !cardDrag.dragging()) {
      const w = box.offsetWidth
      const h = box.offsetHeight
      setPlaced(
        rect === null ||
          rect.bottom < pos.y ||
          rect.top > pos.y + h ||
          rect.right < pos.x ||
          rect.left > pos.x + w,
      )
    }
    if (rect === null) return setBelow(false)
    // Moved only when it is actually in the way where it stands: a card that
    // changes sides whenever the ring stirs never holds still to be read.
    const r = box?.getBoundingClientRect()
    if (r && (rect.bottom < r.top || rect.top > r.bottom)) return
    const middle = rect.top + rect.height / 2
    setBelow(middle < window.innerHeight / 2)
  }, [rect, folded, step])

  // Folding always lands the tab at the top in the middle, where it is looked
  // for; the card keeps its own place and comes back to it on unfolding.
  useEffect(() => {
    if (folded) tabDrag.reset()
  }, [folded])

  // A fresh drag puts the card where the finger leaves it, whatever lay
  // beneath it before.
  useEffect(() => {
    if (pos) setPlaced(true)
  }, [pos])

  const moved = pos !== null && placed

  const fromGame = useGame((s) => s.practiceReturn !== 'title')

  return (
    <>
      {rect && !folded && (
        <div
          aria-hidden
          className="anim-beacon pointer-events-none fixed z-[54] rounded-md"
          style={{
            left: rect.left - 3,
            top: rect.top - 3,
            width: rect.width + 6,
            height: rect.height + 6,
            // A pale rim against the control, a red glow beyond it, and the
            // rest of the screen put lightly in shade.
            boxShadow:
              '0 0 0 3px rgb(255 250 235 / 0.95), 0 0 20px 6px rgb(195 58 43 / 0.45), 0 0 0 9999px rgb(20 14 8 / 0.2)',
          }}
        />
      )}

      {folded ? (
        // Folded to a tab that says what it is and what a tap on it does:
        // a portrait alone was a face nobody thought to press. No way out on
        // it: a tab this small is tapped by accident, and ending the tutorial
        // is one unfold away.
        <div
          ref={tab}
          data-tour-tab
          className="paper anim-rise fixed left-1/2 z-[55] flex -translate-x-1/2 touch-none items-center gap-1 whitespace-nowrap rounded-full p-1 shadow-xl select-none"
          style={
            tabDrag.pos
              ? { left: tabDrag.pos.x, top: tabDrag.pos.y, translate: 'none' }
              : { top: 'calc(var(--safe-t, 0px) + 100px)' }
          }
          {...tabDrag.handlers}
        >
          <button
            type="button"
            className="flex min-h-8 items-center gap-1.5 rounded-full pr-1"
            onClick={() => useHelp.setState({ folded: false })}
          >
            <GuidePortrait size={26} />
            <span className="smallcaps text-rot text-[10px] tracking-[0.15em]">{t('tour.title')}</span>
            <span className="tnum text-ink-soft text-[10px]">
              {t('tour.step', { n: step + 1, total: STEPS.length })}
            </span>
            <span className="bg-press rounded-full px-2 py-0.5 text-[11px] font-semibold text-white">
              {t('tour.unfold')} ▾
            </span>
          </button>
        </div>
      ) : (
        // The card is the Kapitän's slip itself: one line saying what this is
        // and how far along, his words, and the ways on and out. Kept short
        // on a phone, where every line of it is a line of the game hidden.
        <div
          ref={card}
          role="dialog"
          aria-label={t('tour.title')}
          data-tour-step={step}
          className="paper-slip anim-rise fixed inset-x-0 z-[55] mx-auto w-[calc(100%-1rem)] max-w-md rounded-lg border border-black/20 px-3 pt-1 pb-1.5 shadow-2xl lg:mr-[412px]"
          style={
            moved
              ? { left: pos!.x, top: pos!.y, right: 'auto', bottom: 'auto', margin: 0 }
              : below
                ? { bottom: 'calc(var(--safe-b, 0px) + 0.5rem)' }
                : { top: 'calc(var(--safe-t, 0px) + 100px)' }
          }
        >
          {/* The header is the handle, as the grip above it says: drag the
              card anywhere it is in the way of. The buttons on it stay
              buttons. */}
          <div
            className="cursor-grab touch-none select-none active:cursor-grabbing"
            {...cardDrag.handlers}
          >
            <div className="mx-auto h-1 w-8 rounded-full bg-black/20" aria-hidden />
            <div className="flex items-center gap-2">
              <GuidePortrait size={30} />
              <p className="smallcaps min-w-0 flex-1 truncate text-[10px] tracking-[0.18em]">
                <span className="text-rot font-bold">{t('tour.badge')}</span>{' '}
                <span className="tnum text-black/50">
                  {t('tour.step', { n: step + 1, total: STEPS.length })}
                </span>
              </p>
              <button
                type="button"
                className="min-h-7 shrink-0 px-1 text-[11px] text-black/55 underline"
                onClick={() => useHelp.setState({ folded: true })}
              >
                {t('tour.hide')} ▴
              </button>
            </div>
          </div>

          <p className="text-press mt-0.5 text-[15px] leading-snug font-semibold" aria-live="polite">
            <Emph text={t(current.text)} strong="press-dark font-bold" />{'\u00a0'}<Stop />
          </p>
          {blocked && <p className="text-rot mt-0.5 text-[13px] leading-snug">{t('tour.closeSheet')}</p>}

          <div className="mt-1 flex flex-wrap items-center gap-x-3">
            <button type="button" className="min-h-8 text-[12px] text-black/60 underline" onClick={openHandbook}>
              {t('hb.open')}
            </button>
            {last ? (
              <>
                <button
                  type="button"
                  className="min-h-8 text-[12px] text-black/60 underline"
                  onClick={() => useHelp.setState({ folded: true })}
                >
                  {t('tour.keepGoing')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary ml-auto !min-h-8 !px-3 !py-1 text-[12px]"
                  onClick={endTour}
                >
                  {t(fromGame ? 'tour.endBack' : 'tour.end')}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="min-h-8 text-[12px] text-black/60 underline" onClick={endTour}>
                  {t(fromGame ? 'tour.endBack' : 'tour.end')}
                </button>
                {current.manual && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary ml-auto !min-h-8 !px-4 !py-1 text-[12px]"
                    onClick={() => useHelp.setState({ step: step + 1 })}
                  >
                    {t('tour.next')}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
