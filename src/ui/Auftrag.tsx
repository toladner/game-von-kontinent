import { useMemo, useState } from 'react'
import { tradeContact } from '@engine/persona'
import { goodOf, portOf, type EngineContext } from '@engine/context'
import { exportsAt, sellPriceAt } from '@engine/market'
import {
  auftragPenalty,
  DAMAGED_PREMIUM_RATE,
  lotForAuftrag,
  openBoard,
  takenAuftraege,
} from '@engine/auftraege'
import {
  arrivalAt,
  closureAt,
  courseOrigin,
  portAt,
  quoteSale,
  voyageTimesFrom,
} from '@engine/selectors'
import {
  flagship,
  type Frachtauftrag,
  type GameState,
  type PlayerState,
  type Quittung,
  type VehicleInstance,
} from '@engine/state'
import { bcp47, named } from '@i18n/locale'
import { PLAYER_COLORS } from '@app/store'
import { useT } from '@app/locale'
import { GoodIcon } from './GoodIcon'
import { Emph } from './Emph'
import { Portrait } from './Portrait'
import { Sheet, type SheetSnap } from './Sheet'
import { durationText } from './useNow'

/**
 * Frachtaufträge, as the merchant meets them: a shipper on the quay with a
 * lot to send far, a consignee at the far end who has been waiting for it,
 * and between the two a slip that says what is to be won and what lost.
 */

/** "Do 18:40" — a deadline days off needs its day as well as its hour. */
export function whenText(at: number, locale: 'de' | 'en'): string {
  return new Date(at).toLocaleString(bcp47(locale), {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Whether the lot the shipper handed over is still aboard. */
function shippersLotAboard(player: PlayerState, auftrag: Frachtauftrag): boolean {
  return player.fleet.some((v) => v.cargo.some((c) => c.auftrag === auftrag.id))
}

/**
 * The terms, as a ledger. Asked for in so many words: what there is to win
 * and what to lose has to be plain before anybody says yes — so two lines of
 * figures, signed and coloured, and the time it takes beneath them.
 */
export function AuftragSlip({
  ctx,
  state,
  player,
  auftrag,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  auftrag: Frachtauftrag
}) {
  const { t, num, locale } = useT()
  const good = goodOf(ctx, auftrag.goodId)
  const to = portOf(ctx, auftrag.to)
  // What the lot would fetch there today; the market may have moved by the
  // time she arrives, so it is shown as the market, not as a promise.
  const market = sellPriceAt(ctx, state, auftrag.to, auftrag.goodId)
  const strafe = auftragPenalty(ctx, auftrag, true)
  const lot = auftragPenalty(ctx, auftrag, false) - strafe
  const offered = auftrag.status === 'angeboten'
  const aboard = offered || shippersLotAboard(player, auftrag)

  return (
    <div className="paper-card rounded-[2px] px-3 py-2.5 text-left" data-tour="offer-slip">
      <div className="flex items-center gap-2.5">
        <GoodIcon goodId={good.id} size={38} />
        <div className="min-w-0 flex-1">
          <p className="smallcaps press-green text-[15px] leading-tight font-bold">
            {named(good)[locale]}
          </p>
          <p className="text-ink-soft text-[12px] leading-tight">
            {t('auftrag.slip.to')} <span className="font-semibold">{named(to)[locale]}</span>
            {offered && (
              <>
                {' · '}
                {t('auftrag.slip.load')} {t('auftrag.slip.free')}
              </>
            )}
          </p>
        </div>
      </div>

      <dl
        className="teletype mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 border-t border-black/15 pt-2 text-[13px]"
        data-tour="offer-terms"
      >
        <dt>{t('auftrag.slip.win')}</dt>
        <dd className="text-press tnum text-right font-bold">
          +{num(auftrag.premium + market)}
        </dd>
        <dd className="text-ink-faint col-span-2 pl-3 font-sans text-[11.5px] tracking-normal">
          {t('auftrag.slip.winParts', { premium: num(auftrag.premium), market: num(market) })}
        </dd>
        <dt>{t('auftrag.slip.lose')}</dt>
        <dd className="text-rot tnum text-right font-bold">
          −{num(aboard ? strafe : strafe + lot)}
        </dd>
        <dd className="text-ink-faint col-span-2 pl-3 font-sans text-[11.5px] tracking-normal">
          {aboard
            ? t('auftrag.slip.loseParts', { lot: num(lot) })
            : t('auftrag.slip.loseLot', { penalty: num(strafe), lot: num(lot) })}
        </dd>
        <dt className="mt-1">{t('auftrag.slip.sailing')}</dt>
        <dd className="tnum mt-1 text-right">{durationText(auftrag.sailingMs)}</dd>
        <dt>{t('auftrag.slip.deadline')}</dt>
        <dd className="tnum text-right font-semibold">{whenText(auftrag.deadline, locale)}</dd>
      </dl>
    </div>
  )
}

/** A face on the quay, with role and name, as the Landfall draws the Makler. */
function Contact({ orderId, role }: { orderId: string; role: 'befrachter' | 'empfaenger' }) {
  const { locale } = useT()
  const who = useMemo(() => tradeContact(orderId, role), [orderId, role])
  return (
    <>
      <Portrait traits={who.portrait} size={72} />
      <p className="smallcaps text-ink-soft mt-1.5 text-[11px]">{who.role[locale]}</p>
      <p className="display text-lg leading-tight">{who.name}</p>
    </>
  )
}

/**
 * The shipper's page: opens as the merchant steps ashore in a harbour where
 * an order is waiting, before the hold and the Angebot.
 */
export function AuftragOfferSheet({
  ctx,
  state,
  player,
  auftrag,
  snap,
  onSnap,
  title,
  subtitle,
  accent,
  onAccept,
  onDecline,
  onShowOnMap,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  auftrag: Frachtauftrag
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  title: string
  subtitle?: string
  accent?: string
  onAccept: () => void
  onDecline: () => void
  /** Slide the sheet aside and find the destination on the plan. */
  onShowOnMap?: (portId: string) => void
}) {
  const { t, num, locale } = useT()
  const good = goodOf(ctx, auftrag.goodId)
  const to = portOf(ctx, auftrag.to)
  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={title}
      subtitle={subtitle}
      accent={accent}
      footer={
        <div className="flex gap-2">
          <button className="btn flex-1 text-base" onClick={onDecline}>
            {t('auftrag.offer.decline')}
          </button>
          <button className="btn btn-primary flex-[2] text-base" onClick={onAccept} data-tour="offer-accept">
            {t('auftrag.offer.accept')}
          </button>
        </div>
      }
    >
      <div className="anim-fade flex flex-col items-center px-2 text-center">
        <Contact orderId={auftrag.id} role="befrachter" />
        <h3 className="display letterpress mt-2 text-2xl leading-tight">
          {t('auftrag.offer.headline')}
        </h3>
        {auftrag.offen && (
          <p className="smallcaps text-ink-soft mt-0.5 text-[11px]">{t('auftrag.offer.open')}</p>
        )}
        <div className="paper-slip mx-auto mt-2 max-w-sm rounded-sm px-3.5 py-2.5" data-tour="offer-ask">
          <p className="text-press text-[15px] leading-relaxed font-semibold">
            <Emph
              text={t('auftrag.offer.ask', {
                good: named(good)[locale],
                port: named(to)[locale],
                premium: num(auftrag.premium),
              })}
              strong="press-dark font-bold"
            />
          </p>
        </div>
        <div className="mt-3 w-full max-w-sm">
          <AuftragSlip ctx={ctx} state={state} player={player} auftrag={auftrag} />
        </div>
        {/* How far is far: a name alone says little to somebody who has not
            sailed there yet. */}
        {onShowOnMap && (
          <button
            className="btn btn-sm mt-2.5 w-full max-w-sm text-[14px]"
            onClick={() => onShowOnMap(auftrag.to)}
            data-tour="offer-map"
          >
            {t('auftrag.offer.showMap', { port: named(to)[locale] })}
          </button>
        )}
        <p className="text-ink-faint mx-auto mt-2.5 max-w-sm text-[12px] leading-snug">
          {t('auftrag.offer.terms')}
          {state.config.autoDeliver && <> {t('auftrag.offer.terms.frist')}</>}
        </p>
      </div>
    </Sheet>
  )
}

/**
 * The consignee's page: opens as the merchant steps ashore at the order's
 * destination. The hand-over is a button, not a thing that happens behind
 * the merchant's back — it is the moment the long voyage was for.
 */
export function AuftragDeliverySheet({
  ctx,
  state,
  player,
  auftrag,
  snap,
  onSnap,
  title,
  subtitle,
  accent,
  onDeliver,
  onLater,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  auftrag: Frachtauftrag
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  title: string
  subtitle?: string
  accent?: string
  onDeliver: () => void
  onLater: () => void
}) {
  const { t, num, locale } = useT()
  const good = goodOf(ctx, auftrag.goodId)
  const lot = lotForAuftrag(flagship(player).cargo, auftrag)
  const from = portOf(ctx, auftrag.from)
  const premium = lot?.damaged
    ? Math.round((auftrag.premium * DAMAGED_PREMIUM_RATE) / 1000) * 1000
    : auftrag.premium
  // What the consignee pays for the lot actually handed over, priced as the
  // engine prices it — a lot that met the weather fetches the damaged rate.
  const price = lot
    ? quoteSale(ctx, state, lot, auftrag.to).price
    : sellPriceAt(ctx, state, auftrag.to, auftrag.goodId)

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={title}
      subtitle={subtitle}
      accent={accent}
      footer={
        lot ? (
          <button className="btn btn-primary w-full text-base" onClick={onDeliver} data-tour="order-deliver">
            {t('auftrag.deliver.button')} · +{num(premium + price)}
          </button>
        ) : (
          <button className="btn w-full text-base" onClick={onLater}>
            {t('auftrag.deliver.later')}
          </button>
        )
      }
    >
      <div className="anim-fade flex h-full flex-col items-center justify-center px-2 text-center">
        <Contact orderId={auftrag.id} role="empfaenger" />
        <h3 className="display letterpress mt-2 text-2xl leading-tight">
          {t('auftrag.deliver.headline')}
        </h3>
        <div className="paper-slip mx-auto mt-2 max-w-sm rounded-sm px-3.5 py-2.5">
          <p className="text-press text-[15px] leading-relaxed font-semibold">
            <Emph
              text={t(lot ? 'auftrag.deliver.thanks' : 'auftrag.deliver.missing', {
                good: named(good)[locale],
                from: named(from)[locale],
              })}
              strong="press-dark font-bold"
            />
          </p>
        </div>
        {lot && (
          <p className="teletype mt-3 text-[13px]">
            {t('auftrag.deliver.pay', { premium: num(premium), price: num(price) })}
          </p>
        )}
        {lot?.damaged && (
          <p className="text-rot mx-auto mt-1.5 max-w-sm text-[12px] leading-snug">
            {t('auftrag.deliver.damaged')}
          </p>
        )}
      </div>
    </Sheet>
  )
}

/** Receipts already read on this device, so the quay shows each once. */
const RECEIPTS_SEEN = 'vk.quittungen'

const receiptKey = (q: Quittung) => `${q.id}@${q.deadline}`

export function receiptsSeen(): readonly string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECEIPTS_SEEN) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}

export function receiptUnseen(q: Quittung, seen: readonly string[]): boolean {
  return !seen.includes(receiptKey(q))
}

/** Marks it read, and returns the list as it now stands. */
export function markReceiptSeen(q: Quittung): readonly string[] {
  const seen = [...receiptsSeen(), receiptKey(q)].slice(-30)
  try {
    localStorage.setItem(RECEIPTS_SEEN, JSON.stringify(seen))
  } catch {
    // Private mode: shown once per visit to the quay instead.
  }
  return seen
}

/**
 * Edition 8: the consignee's word, waiting on the quay, after he came down
 * at the deadline and took the lot while the merchant was not looking.
 */
export function AuftragReceiptSheet({
  ctx,
  receipt,
  snap,
  onSnap,
  title,
  subtitle,
  accent,
  onDone,
}: {
  ctx: EngineContext
  receipt: Quittung
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  title: string
  subtitle?: string
  accent?: string
  onDone: () => void
}) {
  const { t, num, locale } = useT()
  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={title}
      subtitle={subtitle}
      accent={accent}
      footer={
        <button className="btn btn-primary w-full text-base" onClick={onDone}>
          {t('auftrag.deliver.later')}
        </button>
      }
    >
      <div className="anim-fade flex h-full flex-col items-center justify-center px-2 text-center">
        <Contact orderId={receipt.id} role="empfaenger" />
        <h3 className="display letterpress mt-2 text-2xl leading-tight">
          {t('auftrag.receipt.headline')}
        </h3>
        <div className="paper-slip mx-auto mt-2 max-w-sm rounded-sm px-3.5 py-2.5">
          <p className="text-press text-[15px] leading-relaxed font-semibold">
            <Emph
              text={t('auftrag.receipt.thanks', {
                good: named(goodOf(ctx, receipt.goodId))[locale],
                from: named(portOf(ctx, receipt.from))[locale],
              })}
              strong="press-dark font-bold"
            />
          </p>
        </div>
        <p className="teletype mt-3 text-[13px]">
          {t('auftrag.receipt.paid', { premium: num(receipt.premium), price: num(receipt.price) })}
        </p>
        {receipt.damaged && (
          <p className="text-rot mx-auto mt-1.5 max-w-sm text-[12px] leading-snug">
            {t('auftrag.deliver.damaged')}
          </p>
        )}
      </div>
    </Sheet>
  )
}

/**
 * The order in hand, wherever the ship is.
 *
 * Asked for: which order there is, whether the lot is aboard, and if it is
 * not, where the nearest one is to be had — each a button to that harbour,
 * from which a course is one more tap. The destination likewise.
 */
export function AuftragSheet({
  ctx,
  state,
  player,
  auftrag,
  orders = [],
  onPick,
  now,
  snap,
  onSnap,
  onOpenPort,
  onGiveUp,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  auftrag: Frachtauftrag
  /** Every order in hand: with more than one, a tab for each destination. */
  orders?: readonly Frachtauftrag[]
  onPick?: (id: string) => void
  now: number
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  onOpenPort: (portId: string) => void
  onGiveUp: () => void
}) {
  const { t, num, locale } = useT()
  /** The order whose giving-up was asked once; the next tap gives it up. */
  const [confirming, setConfirming] = useState<string | null>(null)
  const good = goodOf(ctx, auftrag.goodId)
  const to = portOf(ctx, auftrag.to)
  const ship = flagship(player)
  const lot = lotForAuftrag(ship.cargo, auftrag)
  const bound = ship.voyage?.destination === auftrag.to
  const lying = !ship.voyage && portAt(ctx, ship.nodeId) === auftrag.to
  const eta = bound ? arrivalAt(ctx, state, player) : null

  // Where a lot is to be had, nearest first, reckoned from where she can
  // next take a new course — the mark ahead of her if she is at sea.
  const sources = useMemo(() => {
    if (lot && !lot.damaged) return []
    const origin = courseOrigin(state, ship)
    const asFrom: VehicleInstance = { ...ship, nodeId: origin.node, cameFrom: origin.cameFrom, voyage: null }
    const times = voyageTimesFrom(ctx, state, asFrom)
    const lead = Math.max(0, origin.at - state.now)
    return [...ctx.portsById.keys()]
      .filter(
        (p) =>
          exportsAt(ctx, state, p).includes(auftrag.goodId) &&
          !closureAt(state, p) &&
          (p === origin.node || times.has(p)),
      )
      .map((p) => ({ portId: p, ms: p === origin.node ? lead : lead + times.get(p)! }))
      .sort((a, b) => a.ms - b.ms)
      .slice(0, 3)
  }, [ctx, state, ship, lot, auftrag.goodId])

  const outOfStock = (state.bankStock[auftrag.goodId] ?? 0) <= 0
  const penalty = auftragPenalty(ctx, auftrag, shippersLotAboard(player, auftrag))

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('auftrag.sheet.title')}
      subtitle={t('auftrag.sheet.subtitle', { good: named(good)[locale], port: named(to)[locale] })}
    >
      {orders.length > 1 && onPick && (
        <div className="mb-3 flex flex-wrap justify-center gap-1.5" role="tablist">
          {orders.map((o) => (
            <button
              key={o.id}
              role="tab"
              aria-selected={o.id === auftrag.id}
              className={`btn min-h-0 px-2.5 py-1 text-[13px] ${o.id === auftrag.id ? 'btn-primary' : ''}`}
              onClick={() => onPick(o.id)}
            >
              {named(portOf(ctx, o.to))[locale]}
            </button>
          ))}
        </div>
      )}
      <p
        className={`teletype mb-2 text-center text-[13px] ${eta && eta > auftrag.deadline ? 'text-rot' : ''}`}
      >
        {lying
          ? t('auftrag.sheet.lying', {
              port: named(to)[locale],
              duration: durationText(auftrag.deadline - now),
            })
          : eta
            ? t(eta <= auftrag.deadline ? 'auftrag.sheet.onTime' : 'auftrag.sheet.tooLate', {
                eta: whenText(eta, locale),
                deadline: whenText(auftrag.deadline, locale),
              })
            : t('auftrag.sheet.left', { duration: durationText(auftrag.deadline - now) })}
      </p>
      {/* Edition 8: nobody need sit up for the hour. */}
      {state.config.autoDeliver && (
        <p className="text-ink-soft mx-auto mb-2 max-w-sm text-center text-[12px] leading-snug italic">
          {t('auftrag.sheet.promise', { port: named(to)[locale] })}
        </p>
      )}

      <AuftragSlip ctx={ctx} state={state} player={player} auftrag={auftrag} />

      <div className="mt-3 space-y-2">
        <p className="text-[14px] leading-snug">
          {lot && !lot.damaged
            ? t('auftrag.sheet.aboard')
            : lot
              ? t('auftrag.sheet.aboardDamaged')
              : t('auftrag.sheet.missing', { good: named(good)[locale] })}
        </p>

        {sources.length > 0 &&
          (outOfStock ? (
            <p className="text-ink-soft text-[13px]">{t('auftrag.sheet.nowhere')}</p>
          ) : (
            <ul className="space-y-1.5">
              {sources.map((s) => (
                <li key={s.portId}>
                  <button
                    className="btn flex w-full items-center justify-between text-[14px]"
                    onClick={() => onOpenPort(s.portId)}
                  >
                    <span className="font-semibold">{named(portOf(ctx, s.portId))[locale]}</span>
                    <span className="tnum text-ink-soft text-[12px]">
                      {s.ms > 0 ? durationText(s.ms) : t('auftrag.sheet.here')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ))}

        <button
          className="btn btn-primary w-full text-base"
          onClick={() => onOpenPort(auftrag.to)}
          data-tour="order-destination"
        >
          {t('auftrag.sheet.destination')}
        </button>
        {bound && (
          <p className="text-ink-soft text-center text-[12px]">{t('auftrag.sheet.bound')}</p>
        )}

        <hr className="rule-double mx-auto my-4 w-2/3" />
        {confirming === auftrag.id ? (
          <button className="btn btn-warn w-full" onClick={onGiveUp}>
            {t('auftrag.sheet.giveUp.confirm', { penalty: num(penalty) })}
          </button>
        ) : (
          <button className="btn w-full" onClick={() => setConfirming(auftrag.id)}>
            {t('auftrag.sheet.giveUp')}
          </button>
        )}
      </div>
    </Sheet>
  )
}

/**
 * Edition 4: the notice on this quay, if one of the open board's orders
 * hangs here. What it is, what it pays, how long it stays up — and that it
 * goes to whoever ties up first.
 */
export function OpenNotice({
  ctx,
  state,
  portId,
}: {
  ctx: EngineContext
  state: GameState
  portId: string
}) {
  const { t, num, locale } = useT()
  const open = openBoard(state).find((o) => o.from === portId)
  if (!open) return null
  return (
    <div className="paper-slip mb-3 rounded-sm px-3 py-2">
      <h3 className="smallcaps text-ink-soft mb-1 flex items-center gap-1.5 text-[11px]">
        <SealGlyph size={14} />
        {t('auftrag.open.title')}
      </h3>
      <p className="text-[13px] leading-snug">
        <Emph
          text={t('auftrag.open.here', {
            good: named(goodOf(ctx, open.goodId))[locale],
            port: named(portOf(ctx, open.to))[locale],
            premium: num(open.premium),
          })}
        />
      </p>
      <p className="text-ink-soft mt-1 text-[12px]">
        {t('auftrag.open.until', { when: whenText(open.expiresAt, locale) })}
      </p>
    </div>
  )
}

/**
 * Who is under contract to bring something to this harbour, and by when.
 *
 * Every order taken up is chalked on the plan in its house's colour; this is
 * what a tap on that seal reads. Nothing shows for a harbour no order is
 * bound for, and only orders taken up count — an offer is between the
 * shipper and one house.
 */
export function OrdersBound({
  ctx,
  state,
  portId,
  viewerId,
  onShowPlayer,
}: {
  ctx: EngineContext
  state: GameState
  portId: string
  viewerId: string | null
  onShowPlayer?: (playerId: string) => void
}) {
  const { t, locale } = useT()
  const bound = state.players.flatMap((p) =>
    takenAuftraege(p)
      .filter((a) => a.to === portId)
      .map((order) => ({ p, order })),
  )
  if (bound.length === 0) return null
  return (
    <div className="mb-3">
      <h3 className="smallcaps text-ink-soft mb-1.5 flex items-center gap-1.5 text-[11px]">
        <SealGlyph size={14} />
        {t('auftrag.bound.title')}
      </h3>
      <ul className="space-y-1 text-[13px] leading-snug">
        {bound.map(({ p, order }) => {
          const ink = PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length]!.ink
          const text = t(p.id === viewerId ? 'auftrag.bound.yours' : 'auftrag.bound.line', {
            name: p.name,
            good: named(goodOf(ctx, order.goodId))[locale],
            when: whenText(order.deadline, locale),
          })
          const body = (
            <>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: ink }}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <Emph text={text} />
              </span>
            </>
          )
          return (
            <li key={order.id}>
              {onShowPlayer && p.id !== viewerId ? (
                <button
                  type="button"
                  className="focusable flex min-h-0 w-full items-center gap-2 py-0.5 text-left"
                  onClick={() => onShowPlayer(p.id)}
                >
                  {body}
                </button>
              ) : (
                <div className="flex items-center gap-2 py-0.5">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * A sealed letter: the order in hand, on the instrument strip.
 *
 * Folded paper with a wax seal where the flap meets — a merchant's contract
 * rather than a quest marker.
 */
export function SealGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden>
      <path
        d="M3.5 6.5h17v11h-17z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 6.5l8.5 6.5 8.5-6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="2.6" fill="currentColor" />
    </svg>
  )
}
