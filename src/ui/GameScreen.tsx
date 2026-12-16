import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { Board, OPEN_NOTICE_INK } from './Board'
import { PortSheet, MarketReport, PortPreviewSheet } from './PortPanel'
import { AuftragSheet, SealGlyph, whenText } from './Auftrag'
import { openBoard, takenAuftraege } from '@engine/auftraege'
import { KonjunkturSlip } from './Cards'
import { Portrait, PortraitRing } from './Portrait'
import { PlayerHUD, useCountUp } from './PlayerHUD'
import { Die } from './Dice'
import { CargoHold } from './Cargo'
import { Sheet, Tabs, type SheetSnap } from './Sheet'
import { SettingsSheet } from './Settings'
import { TelegramForm } from './Telegram'
import { FleetSheet } from './FleetSheet'
import { PigeonSheet } from './PigeonSheet'
import {
  formatMoney,
  isNoteworthy,
  PLAYER_COLORS,
  playerLabel,
  useGame,
  type LogLine,
} from '@app/store'
import {
  arrivalAt,
  legalSteps,
  marketReport,
  portAt,
  standings,
  voyageEndsAt,
} from '@engine/selectors'
import { konjunkturOutcome, type HarbourStep } from '@engine/advice'
import { AnchorGlyph, GearGlyph, NewsGlyph } from './Glyphs'
import { Emph } from './Emph'
import { Nearby, portsNear, shipsNear, vesselAt } from './Nearby'
import type { GameEvent } from '@engine/actions'
import {
  cargoValue,
  flagship,
  netWorth,
  type GameState,
  type PlayerState,
} from '@engine/state'
import type { EngineContext } from '@engine/context'
import { clockText, durationText, roughDuration, untilText, useNow } from './useNow'
import { useArrivalNotice } from './useArrivalNotice'
import { PLAYER_COLORS as COLORS } from '@app/store'
import { useT } from '@app/locale'
import { useHelp } from '@app/help'
import { bcp47, named, type Locale } from '@i18n/locale'
import { t as translate } from '@i18n'

type SheetKind =
  | 'port'
  | 'kontor'
  | 'runde'
  | 'konjunktur'
  | 'ende'
  | 'flotte'
  | 'taube'
  | 'nachrichten'
  | 'vorschau'
  | 'einstellungen'
  | 'auftrag'
  | null

export function GameScreen() {
  const ctx = useGame((s) => s.ctx)
  const state = useGame((s) => s.state)!
  const dispatch = useGame((s) => s.dispatch)
  const notice = useGame((s) => s.notice)
  const dismiss = useGame((s) => s.dismissNotice)
  const log = useGame((s) => s.log)
  const lastEvents = useGame((s) => s.lastEvents)
  const newsSeen = useGame((s) => s.newsSeen)
  const markNewsRead = useGame((s) => s.markNewsRead)
  const abandon = useGame((s) => s.abandon)
  const leave = useGame((s) => s.leave)

  const acting = useGame((s) => s.acting())
  const setActing = useGame((s) => s.setActing)
  const net = useGame((s) => s.net)
  // At the practice table the other house sails itself; its helm is not ours.
  const practice = useGame((s) => s.practice)
  const myTurn = useGame((s) => s.myTurn())
  const focus = useGame((s) => s.focus)
  const announceFocus = useGame((s) => s.announceFocus)

  const { t, tn, render } = useT()
  const realtime = state.config.travel === 'echtzeit'
  const now = useNow(1000, realtime)

  // Round play follows the turn; real-time play follows whoever this device
  // is commanding.
  /**
   * Whether this device has a seat at all.
   *
   * A watcher who joined a table that had already sailed gets no playerId,
   * and the screen used to fall through to `players[0]` — handing them the
   * first player's ship, name, cash and harbour as though it were their own,
   * while every tap vanished. Better to say so.
   */
  const seated = !net || net.playerId !== null
  const player = (realtime ? acting : state.players[state.activeIndex]) ?? state.players[0]!
  const voyage = flagship(player).voyage ?? null
  const portId = voyage ? null : portAt(ctx, flagship(player).nodeId)
  const targets = state.phase === 'move' ? legalSteps(ctx, player) : []

  const [kind, setKind] = useState<SheetKind>(null)
  // Into the tutorial or back out of it is another table under the same
  // screen: the sheet it was started from, Einstellungen as a rule, belongs
  // to the one left behind.
  useEffect(() => {
    setKind(null)
  }, [practice])
  const wide = useWide()
  // The tutorial waits on sheets being opened, and cannot see them otherwise.
  useEffect(() => {
    useHelp.setState({ sheet: kind })
  }, [kind])
  /**
   * How far a sheet stands open. The whole way, as a rule: half a sheet on a
   * phone is half a page unread. Only what is about a place on the chart —
   * a harbour or a ship looked at from there — stops halfway, so the place
   * stays in sight above it.
   */
  const [snap, setSnap] = useState<SheetSnap>('full')
  const [pigeonFor, setPigeonFor] = useState<string | null>(null)
  const [greeting, setGreeting] = useState(true)
  const [marked, setMarked] = useState<{ portId: string; nonce: number } | null>(null)
  /** A harbour being looked at from the sea, before deciding to sail there. */
  const [preview, setPreview] = useState<string | null>(null)
  /** Whose Kontor is open: null is one's own. */
  const [shownId, setShownId] = useState<string | null>(null)
  /** Which of the orders in hand the order sheet is showing. */
  const [auftragId, setAuftragId] = useState<string | null>(null)

  /**
   * A new harbour under the keel, or the wheel in somebody else's hands: the
   * Makler comes aboard before the ledgers do. Kept out here rather than in
   * the sheet so that closing and reopening it mid-visit does not repeat the
   * welcome.
   */
  useEffect(() => {
    setGreeting(portId !== null)
    setMarked(null)
  }, [portId, player.id])

  // The harbour opens itself; everything else waits to be asked for.
  useEffect(() => {
    if (!seated) return
    if (realtime) {
      // The plan stays uncovered unless something is asked for; arriving in
      // harbour offers a button rather than taking over the screen.
      if (state.phase === 'over') {
        setKind('ende')
        setSnap('full')
      } else if (!portId) {
        setKind((k) => (k === 'port' ? null : k))
      }
      return
    }
    if (state.phase === 'port') {
      setKind('port')
      setSnap('full')
    } else if (state.phase === 'konjunktur') {
      setKind('konjunktur')
      setSnap('full')
    } else if (state.phase === 'over') {
      setKind('ende')
      setSnap('full')
    } else {
      setKind(null)
    }
  }, [state.phase, state.activeIndex, realtime, portId, seated])

  useEffect(() => {
    if (!notice) return
    const t = setTimeout(dismiss, 4200)
    return () => clearTimeout(t)
  }, [notice, dismiss])

  /**
   * What still counts as news to the person holding this device.
   *
   * Over the wire: everything except one's own orders. A merchant does not
   * need the paper to tell him he bought coffee — he was there, he pressed
   * the button, and the Kontor showed him the receipt.
   *
   * At one device: the whole table is watching the same screen, so nothing
   * anybody *does* is news to anybody. What remains is what the world does to
   * them — a levy, a money order, a storm, a shut harbour, the Börse.
   */
  const mine = net?.playerId ?? null
  const isNews = (l: LogLine) =>
    net ? !(mine !== null && l.cause === mine) : isNoteworthy(l.kind)
  const unread = useMemo(
    () => log.filter((l) => l.id > newsSeen && isNews(l)).length,
    [log, newsSeen, mine, net],
  )
  /*
   * Telegrams from the other houses, counted apart. They alone earn the red
   * figure on the paper: at a table of five on the clock everything else
   * kept it at 99+, and a mark that is always lit says nothing. The rest of
   * the news still shows, as a quiet dot.
   */
  const unreadWire = useMemo(
    () => log.filter((l) => l.id > newsSeen && onTheWire(l) && isNews(l)).length,
    [log, newsSeen, mine, net],
  )

  /**
   * Where the unread mark sat when the sheet was opened. Opening marks
   * everything read, so without this the "neu" rules would vanish in the same
   * frame the player went to look at them.
   */
  const [newsMark, setNewsMark] = useState(0)

  const open = (k: SheetKind) => {
    if (k === 'kontor') setShownId(null)
    setKind(k)
    setSnap('full')
    if (k === 'nachrichten') {
      setNewsMark(newsSeen)
      markNewsRead()
    }
  }
  /**
   * A harbour asked about from the plan, a list or an order. The one the
   * ship is lying in opens on its quay — buying, selling, Wohin? — as the
   * button below does; any other is looked at from the sea.
   */
  const showPort = (to: string) => {
    setMarked((m) => ({ portId: to, nonce: (m?.nonce ?? 0) + 1 }))
    if (seated && to === portId) {
      open('port')
      return
    }
    setPreview(to)
    setKind('vorschau')
    setSnap('peek')
  }
  /**
   * Another house's page — from its ship, its order, or its line in the list.
   * Tapped on the chart, it stops halfway, under the ship that was tapped.
   */
  const showPlayer = (id: string, snapTo: SheetSnap = 'full') => {
    setShownId(id === player.id ? null : id)
    setKind('kontor')
    setSnap(snapTo)
  }
  const shown = state.players.find((p) => p.id === shownId) ?? player
  /** The house's own orders, soonest due first, and the one being read. */
  const inHand = takenAuftraege(player)
  const shownOrder = inHand.find((a) => a.id === auftragId) ?? inHand[0]

  // Every order taken up, chalked on the plan in the colour of its house.
  const orders = useMemo(
    () =>
      state.players.flatMap((p) =>
        takenAuftraege(p).map((a) => ({
          portId: a.to,
          ink: COLORS[p.colorIndex % COLORS.length]!.ink,
        })),
      ),
    [state.players],
  )
  const openPorts = useMemo(() => openBoard(state).map((o) => o.from), [state.offeneAuftraege])

  const close = (s: SheetSnap) => {
    if (s === 'closed') setKind(null)
    else setSnap(s)
  }

  // Anything that lands while the sheet is open has been read by definition:
  // it is on the screen the player is looking at. Without this the pill began
  // counting again the moment a storm blew up under the reader's eyes.
  useEffect(() => {
    if (kind === 'nachrichten') markNewsRead()
  }, [kind, log, markNewsRead])

  const highlights = useMemo(
    () => marketReport(ctx, state, player, 5).map((d) => d.portId),
    [ctx, player],
  )

  // Who is winning, recomputed wherever it is shown so the HUD badge and the
  // Kontor table can never disagree.
  const table = useMemo(() => standings(state), [state])

  // Das Handelshaus, einmal zusammengestellt: die Kopfzeile zeigt es je nach
  // Platz als volle Karte oder als Bildnis, aber es ist dasselbe Haus.
  const house = {
    ctx,
    player,
    cargoCount: flagship(player).cargo.length,
    purchasesLeft:
      state.phase === 'port'
        ? state.config.maxPurchasesPerPort - flagship(player).purchasesThisVisit.length
        : null,
    rank: table.find((r) => r.player.id === player.id)?.rank ?? null,
    onOpen: () => open('kontor'),
  }

  // Recentre the plan whenever the turn passes or another ship takes the helm,
  // so nobody has to go looking for their own vessel.
  const focusKey = realtime
    ? `${player.id}:${portId ?? 'see'}`
    : `${state.round}:${state.activeIndex}`
  const focusNonce = useFocusNonce(focusKey)

  const waitingMail = portId ? (player.knowledge.waiting[flagship(player).nodeId] ?? []).length : 0

  // A voyage takes real hours and the point of that is being able to put the
  // phone down, so the ship says when it has made port.
  useArrivalNotice(ctx, state, player, realtime)

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Board
        ctx={ctx}
        state={state}
        legalTargets={targets}
        onPick={(to) => dispatch({ type: 'step', to })}
        focusNode={flagship(player).nodeId}
        // Die grünen Ringe sind Vorschläge, wohin sich die Ladung tragen
        // ließe. Sobald der Kurs steht, sind sie ein überholter Rat, der mit
        // der eingezeichneten Fahrt um dieselbe Karte streitet — und beim
        // Würfeln zählen nur die erreichbaren Felder.
        highlightPorts={state.phase === 'move' || voyage ? [] : highlights}
        now={now}
        focusNonce={focusNonce}
        coursePlayerId={player.id}
        markedPort={marked?.portId ?? null}
        markNonce={marked?.nonce ?? 0}
        orders={orders}
        openOrderPorts={openPorts}
        onPickShip={(id) => showPlayer(id, 'peek')}
        {...(realtime
          ? {
              // A tap opens the harbour rather than committing to it. A long
              // voyage bought with one careless thumb was the old behaviour.
              onPickPort: showPort,
            }
          : {})}
      />

      {/* Kopfzeile: das Handelshaus links, die Leiste rechts. Reicht der Platz
          knapp nicht, werden beide eine Spur kleiner; reicht er gar nicht,
          klappt das Handelshaus auf sein Bildnis ein. */}
      <HeaderRow
        railOpen={kind !== null}
        left={(tight) =>
          !seated ? (
            <div className="paper anim-rise pointer-events-auto max-w-[16rem] rounded-lg px-3 py-2 shadow-lg">
              <p className="smallcaps text-[11px] tracking-[0.2em]">{t('game.spectator')}</p>
              <p className="text-ink-soft text-[12px] leading-snug">{t('game.spectator.note')}</p>
            </div>
          ) : tight ? (
            <HouseBadge {...house} />
          ) : (
            <PlayerHUD {...house} />
          )
        }
      >

        {/* Eine Leiste statt vier Merkzettel: ein Papier, ein Schatten,
            Haarlinien dazwischen.

            Zwei Zeilen statt einer: die Uhr als Überschrift, die Knöpfe als
            Skalen darunter. In einer Zeile war die Leiste breiter als der
            halbe Bildschirm, und für das Handelshaus daneben blieb kein Platz
            mehr — sie rutschte darunter und legte sich auf den Plan.
            Gestapelt ist sie halb so breit und bleibt oben rechts stehen. */}
        <div className="paper anim-rise pointer-events-auto flex flex-col overflow-hidden rounded-lg shadow-lg">
          {realtime ? (
            <ClockCell state={state} now={now} onOpen={() => open('runde')} />
          ) : (
            <RoundCell
              round={state.round}
              total={state.config.totalRounds}
              red={state.config.redFields.includes(state.round)}
              onOpen={() => open('runde')}
            />
          )}

          <div className="flex items-stretch divide-x divide-black/15 border-t border-black/15">
            <Cell
              label={
                unreadWire > 0
                  ? `${t('strip.news.unread', { n: unread })}, ${tn('strip.wire', unreadWire)}`
                  : unread > 0
                    ? t('strip.news.unread', { n: unread })
                    : t('strip.news')
              }
              onOpen={() => open('nachrichten')}
              tour="news"
            >
              <NewsGlyph />
              {unreadWire > 0 ? (
                <span className="bg-rot tnum rounded-full px-1 text-[9px] leading-[1.4] font-bold text-white">
                  {unreadWire > 99 ? '99+' : unreadWire}
                </span>
              ) : (
                unread > 0 && (
                  <span className="bg-gold size-1.5 rounded-full" data-testid="news-dot" aria-hidden />
                )
              )}
            </Cell>

            {/* Der Frachtauftrag, solange einer läuft: was er verlangt und
                wieviel Zeit bleibt, einen Druck entfernt. */}
            {inHand[0] && (
              <Cell
                label={t(inHand.length > 1 ? 'auftrag.stripMany' : 'auftrag.strip', {
                  n: inHand.length,
                  duration: roughDuration(inHand[0].deadline - now),
                })}
                onOpen={() => {
                  setAuftragId(inHand[0]!.id)
                  open('auftrag')
                }}
                tour="orders"
              >
                <SealGlyph />
                <span className="tnum text-[12px] leading-none font-bold">
                  {roughDuration(inHand[0].deadline - now)}
                  {inHand.length > 1 && (
                    <span className="text-ink-soft ml-1 text-[10px]">×{inHand.length}</span>
                  )}
                </span>
              </Cell>
            )}

            {/* Die Konjunktur steht neben der Zeitung, weil sie dasselbe ist:
                was die Welt gerade macht. Erst danach kommt, was das eigene
                Haus angeht. */}
            <MarketCell percent={state.saleModifierPercent} onOpen={() => open('runde')} />

            {/* Nur wenn es etwas zu verwalten gibt: bei einem Schiff, keiner
                Post und geschlossener Werft ist das Register ein Knopf ohne
                Inhalt. Unter Sicht realistisch immer — dort hängen Notizbuch
                und Brieftauben daran, und die sind das halbe Spiel. */}
            {(player.fleet.length > 1 ||
              waitingMail > 0 ||
              state.config.maxFleetSize > 1 ||
              state.config.sicht === 'realistisch') && (
              <Cell
                label={
                  // Two counts, so two phrases: the ships and the letters are
                  // each chosen by their own number and then read one after
                  // the other.
                  waitingMail > 0
                    ? `${tn('strip.fleet', player.fleet.length)}, ${tn('strip.letters', waitingMail)}`
                    : tn('strip.fleet', player.fleet.length)
                }
                onOpen={() => open('flotte')}
                tour="fleet"
              >
                <AnchorGlyph />
                <span className="tnum text-base leading-none font-bold">{player.fleet.length}</span>
                {waitingMail > 0 && (
                  <span className="bg-rot tnum rounded-full px-1 text-[9px] leading-[1.4] font-bold text-white">
                    {waitingMail}
                  </span>
                )}
              </Cell>
            )}

            <Cell label={t('strip.settings')} onOpen={() => open('einstellungen')} tour="settings">
              <GearGlyph />
            </Cell>
          </div>
        </div>
      </HeaderRow>

      {/* Fußzeile. Ruder und Handlungsleiste standen vorher als zwei
          absolute Ebenen übereinander, jede mit einem von Hand gewählten
          Abstand vom unteren Rand; hier ist es eine Spalte, die sich selbst
          staffelt und mitwandert, wenn eine der beiden fehlt. */}
      {/* On a phone an open sheet covers the foot of the screen, so the bar
          steps aside for it. On a wide screen the sheet is a rail at the
          side and the bar stands clear of it: the harbour button has no
          reason to vanish because the news is open. Dice play keeps the
          old rule — its bar is the next move, and that waits for the sheet. */}
      {seated && (kind === null || (wide && realtime)) && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 lg:right-[400px]"
          style={{ paddingBottom: 'calc(var(--safe-b) + 1rem)' }}
        >
          {realtime && !net && !practice && state.players.length > 1 && (
            <HelmSwitcher players={state.players} current={player.id} onPick={setActing} />
          )}
          {realtime ? (
            <RealtimeBar
              ctx={ctx}
              state={state}
              player={player}
              now={now}
              onOpenPort={() => open('port')}
              onShowPort={(to) => setMarked((m) => ({ portId: to, nonce: (m?.nonce ?? 0) + 1 }))}
            />
          ) : (
            <ActionBar
              state={state}
              onRoll={() => dispatch({ type: 'roll' })}
              onEnd={() => dispatch({ type: 'endTurn' })}
              onOpenPort={() => open('port')}
              onDraw={() => dispatch({ type: 'drawKonjunktur' })}
            />
          )}
        </div>
      )}

      {/* Über allem, auch über einem offenen Blatt — eine Absage, die hinter
          dem Blatt verschwindet, ist keine. */}
      {notice && (
        <div className="pointer-events-none absolute inset-x-0 bottom-32 z-40 flex justify-center px-4">
          <p className="paper-card text-rot anim-rise max-w-md rounded-sm px-3 py-2 text-center text-sm shadow-lg">
            {render(notice)}
          </p>
        </div>
      )}

      {kind === 'port' && portId && (
        <PortSheet
          ctx={ctx}
          state={state}
          player={player}
          portId={portId}
          snap={snap}
          onSnap={close}
          onBuy={(goodId) => dispatch({ type: 'buy', goodId })}
          onSell={(uid) => dispatch({ type: 'sell', uid })}
          onAcceptAuftrag={() => dispatch({ type: 'acceptAuftrag' })}
          onDeclineAuftrag={() => dispatch({ type: 'declineAuftrag', id: player.auftrag?.id })}
          onDeliverAuftrag={(id) => dispatch({ type: 'deliverAuftrag', id })}
          onLeave={() => dispatch({ type: 'endTurn' })}
          // Real-time play ends the walk at the chart, not at a gangway.
          onShowMap={realtime ? () => close('closed') : undefined}
          greeting={greeting}
          onEnter={() => setGreeting(false)}
          // Online, a watcher rides along on the active player's panel; the
          // one holding the wheel reports theirs instead. Offline there is
          // only one screen, so neither applies.
          followTab={
            net && !myTurn && focus?.playerId === player.id
              ? (focus.step as HarbourStep)
              : null
          }
          onTabChange={net && myTurn ? (t) => announceFocus(t) : undefined}
          markedPort={marked?.portId ?? null}
          // The same card a tap on the plan opens, reached from the list.
          onOpenPort={realtime ? showPort : undefined}
          // No die in real-time play: naming the harbour is the whole move.
          onSetCourse={
            realtime && portId
              ? (to) => {
                  if (to !== portId) dispatch({ type: 'setCourse', to })
                }
              : undefined
          }
          onLookAt={(to) => {
            // Get out of the way first, then go and find it: the sheet slides
            // to a peek while the plan glides across, and both settle together.
            setMarked((m) => ({ portId: to, nonce: (m?.nonce ?? 0) + 1 }))
            setSnap('peek')
          }}
        />
      )}

      {kind === 'flotte' && (
        <FleetSheet
          ctx={ctx}
          state={state}
          player={player}
          now={now}
          snap={snap}
          onSnap={close}
          onBoard={(vehicleId) => dispatch({ type: 'boardVehicle', vehicleId })}
          onBuy={(kindId) => dispatch({ type: 'buyVehicle', kindId })}
          onSendPigeon={(vehicleId) => {
            setPigeonFor(vehicleId)
            setKind('taube')
            setSnap('full')
          }}
          onCollectMail={() => dispatch({ type: 'collectMail' })}
          onWriteNote={(text) => dispatch({ type: 'writeNote', text })}
        />
      )}

      {kind === 'taube' && pigeonFor && (
        <PigeonSheet
          ctx={ctx}
          state={state}
          player={player}
          vehicleId={pigeonFor}
          snap={snap}
          onSnap={close}
          onSend={(toPort, destination, replyTo) => {
            dispatch({ type: 'sendPigeon', vehicleId: pigeonFor, toPort, destination, replyTo })
            setPigeonFor(null)
            setKind('flotte')
            setSnap('full')
          }}
        />
      )}

      {kind === 'kontor' && (
        <KontorSheet
          ctx={ctx}
          state={state}
          player={shown}
          you={shown.id === player.id && seated}
          viewerId={seated ? player.id : null}
          onShowPlayer={(id) => showPlayer(id)}
          onShowPort={showPort}
          now={now || state.now}
          snap={snap}
          onSnap={close}
        />
      )}

      {kind === 'nachrichten' && (
        <NewsSheet
          log={log}
          players={state.players}
          realtime={realtime}
          now={now || Date.now()}
          sinceId={newsMark}
          isNews={isNews}
          snap={snap}
          onSnap={close}
          // Nur wo jemand am anderen Ende sitzt: ein Tisch über das Netz,
          // und ein eigener Platz daran. An einem Gerät telegrafierte man
          // sich selbst — außer im Tutorial, wo Konsul Krösus mitliest.
          onSend={(net || practice) && seated ? (text) => dispatch({ type: 'telegramm', text }) : null}
        />
      )}

      {kind === 'einstellungen' && (
        <SettingsSheet
          state={state}
          net={net}
          snap={snap}
          onSnap={close}
          onLeave={leave}
          onAbandon={abandon}
        />
      )}

      {kind === 'auftrag' && shownOrder && (
        <AuftragSheet
          ctx={ctx}
          state={state}
          player={player}
          auftrag={shownOrder}
          orders={inHand}
          onPick={setAuftragId}
          now={now}
          snap={snap}
          onSnap={close}
          onOpenPort={showPort}
          onGiveUp={() => {
            dispatch({ type: 'declineAuftrag', id: shownOrder.id })
            setKind(null)
          }}
        />
      )}

      {kind === 'vorschau' && preview && (
        <PortPreviewSheet
          ctx={ctx}
          state={state}
          player={player}
          portId={preview}
          snap={snap}
          onSnap={close}
          /* Lying alongside or already at sea — either way an order can be
             given. What a voyage under way costs is a leg: she finishes the
             one she is on before the new course begins, which the sheet says
             plainly rather than leaving it to be discovered from the clock. */
          onSetCourse={
            realtime && (portId || voyage)
              ? (to) => {
                  dispatch({ type: 'setCourse', to })
                  setKind(null)
                }
              : undefined
          }
          onShowPlayer={(id) => showPlayer(id)}
          onShowPort={showPort}
          now={now || state.now}
        />
      )}

      {kind === 'runde' &&
        (realtime ? (
          <SeasonSheet
            ctx={ctx}
            state={state}
            // Over the wire this device is one house; at one device it is
            // whichever house has the wheel, since there is no other "own".
            you={mine ?? player.id}
            now={now}
            snap={snap}
            onSnap={close}
            onSettings={() => open('einstellungen')}
          />
        ) : (
          <RoundSheet
            state={state}
            snap={snap}
            onSnap={close}
            onSettings={() => open('einstellungen')}
          />
        ))}

      {kind === 'konjunktur' && (
        <KonjunkturSheet
          ctx={ctx}
          state={state}
          player={player}
          snap={snap}
          onSnap={close}
          onDraw={() => dispatch({ type: 'drawKonjunktur' })}
        />
      )}

      {kind === 'ende' && (
        <FinalSheet
          ctx={ctx}
          state={state}
          closing={lastEvents}
          snap={snap}
          onSnap={close}
          onNew={abandon}
          // Over the wire the table stays open for talk after the close.
          onNews={net ? () => open('nachrichten') : null}
          unreadWire={unreadWire}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

/** Der Abstand zwischen Handelshaus und Leiste, in Pixeln wie im Layout. */
const HEADER_GAP = 8
/**
 * So weit darf verkleinert werden, bevor eingeklappt wird.
 *
 * Vier Fünftel sind eine Spur kleiner, nicht kleingedruckt. Was darunter läge,
 * wäre keine Kopfzeile mehr, sondern ein Beipackzettel — dann ist es besser,
 * das Handelshaus auf sein Bildnis einzuklappen und die volle Karte dem
 * Fingertipp zu überlassen.
 */
const HEADER_MIN_SCALE = 0.8
/** Beim Ausklappen ein wenig mehr verlangen als beim Einklappen, sonst
 *  flackert die Karte an der Grenze bei jedem Ticken der Uhr. */
const HEADER_HYSTERESIS = 0.05

/**
 * Das Handelshaus, auf sein Bildnis eingeklappt.
 *
 * Auf einem schmalen Gerät ist die volle Karte fast so breit wie die Leiste,
 * und zwei Drittel davon — Name, Ladung, Ladeluken — stehen dort dauerhaft,
 * obwohl man sie zweimal in der Partie braucht. Das Bildnis allein sagt, wer
 * am Zug ist.
 *
 * Der Tipp darauf öffnet das Kontor, genau wie der Tipp auf die volle Karte.
 * Erst aufklappen und dann noch einmal tippen wären zwei Wege zu derselben
 * Seite, und der erste hätte nichts gezeigt, was auf der zweiten nicht auch
 * steht.
 */
export function HouseBadge({ player, rank, onOpen }: ComponentProps<typeof PlayerHUD>) {
  const { t, num } = useT()
  const color = PLAYER_COLORS[player.colorIndex % PLAYER_COLORS.length]!
  return (
    <button
      onClick={onOpen}
      aria-label={t('game.house.aria', {
        place: rank !== null ? t('game.house.place', { rank }) : '',
        name: player.name,
        cash: num(player.cash),
      })}
      className="paper anim-rise pointer-events-auto grid h-12 w-12 place-items-center rounded-full border-2 shadow-lg"
      data-tour="house"
      style={{ borderColor: color.ink }}
    >
      <Portrait traits={player.persona.portrait} size={36} />
    </button>
  )
}

/**
 * Die Kopfzeile: das Handelshaus links, die Leiste rechts — und beide oben.
 *
 * Nebeneinander passen sie auf ein Telefon, solange das Vermögen sechsstellig
 * bleibt und die Saison keine dreistellige Stundenzahl anzeigt. Danach nicht
 * mehr, und der Umbruch, der bisher als Notnagel diente, half nicht: die
 * Leiste rutschte auf eine zweite Zeile, legte sich quer über den Plan und
 * stand dort trotzdem noch halb aus dem Bild.
 *
 * Statt umzubrechen werden nun beide Karten gleichmäßig verkleinert, bis sie
 * nebeneinander stehen. Gleichmäßig, weil zwei verschieden große Schriften
 * nebeneinander nach Fehler aussähen und nicht nach Platznot.
 *
 * Gemessen wird die ungeskalierte Breite: `transform` rührt das Layout nicht
 * an, deshalb liefert `offsetWidth` weiter das Maß der ungeschrumpften Karte
 * und die Messung kann sich nicht selbst hinterherlaufen.
 *
 * Damit das Layout dem Maßstab folgt statt sich von ihm abzukoppeln, wird die
 * Zeile um genau so viel breiter gesetzt, wie sie danach kleiner gezeichnet
 * wird: 100/k Prozent, mal k gezeichnet, macht wieder genau die Breite des
 * Geräts. Die beiden Karten stehen also weiter an den Enden einer Zeile, die
 * sie nicht verlassen können — übereinanderschieben ist damit unmöglich, auch
 * wenn die Messung einmal danebenliegt.
 */
function HeaderRow({
  left,
  railOpen,
  children,
}: {
  /** Das Handelshaus, das erfährt, ob noch Platz für die volle Karte ist. */
  left: (tight: boolean) => ReactNode
  /**
   * Ein Blatt steht offen. Auf breiten Schirmen ist es eine Schiene am
   * rechten Rand, die sonst die Leiste mit Uhr und Zahnrad zudeckt; die
   * Kopfzeile rückt dann neben sie.
   */
  railOpen: boolean
  children: ReactNode
}) {
  const room = useRef<HTMLDivElement>(null)
  const leftBox = useRef<HTMLDivElement>(null)
  const rightBox = useRef<HTMLDivElement>(null)
  /** Die Breite der vollen Karte, zuletzt gemessen, als sie dastand. */
  const natural = useRef(0)
  const [tight, setTight] = useState(false)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const measure = () => {
      const width = room.current?.clientWidth ?? 0
      // Gemessen wird nur, solange die volle Karte auch dasteht. Sonst liefe
      // die Messung im Kreis: einklappen macht schmal, schmal heißt es paßt,
      // paßt heißt ausklappen, ausklappen macht breit.
      if (!tight && leftBox.current) natural.current = leftBox.current.offsetWidth
      const needed = natural.current + (rightBox.current?.offsetWidth ?? 0) + HEADER_GAP
      if (width <= 0 || natural.current <= 0) return
      const fits = width / needed
      if (fits >= HEADER_MIN_SCALE + (tight ? HEADER_HYSTERESIS : 0)) {
        setTight(false)
        // Auf ganze Prozent gerundet, damit ein Pixel Unterschied an der Uhr
        // nicht jede Sekunde einen neuen Maßstab ergibt.
        setScale(Math.min(1, Math.floor(fits * 100) / 100))
      } else {
        // Eingeklappt steht nur noch das Bildnis links; Platz ist dann reichlich.
        setTight(true)
        setScale(1)
      }
    }
    measure()
    // jsdom kennt den Beobachter nicht; dort bleibt es beim einen Maß.
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    for (const box of [room.current, leftBox.current, rightBox.current]) if (box) watch.observe(box)
    return () => watch.disconnect()
  }, [tight])

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 z-20 px-3 ${railOpen ? 'lg:right-[400px]' : ''}`}
      style={{ paddingTop: 'calc(var(--safe-t) + 0.6rem)' }}
    >
      <div ref={room}>
        <div
          className="flex origin-top-left items-start justify-between gap-2"
          style={{ width: `${100 / scale}%`, transform: `scale(${scale})` }}
        >
          <div ref={leftBox} className="w-max">
            {left(tight)}
          </div>
          <div ref={rightBox} className="w-max">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * One division of the instrument strip.
 *
 * These were four separate floating cards — news, fleet, the clock, the
 * settings gear — each with its own paper, its own shadow and its own gap,
 * and on a telephone they had begun to wrap onto a second line. As cells of a
 * single strip they cost one shadow between them, sit at one height, and read
 * as an instrument panel rather than as things dropped on the chart. They share
 * the width of the strip evenly, because the clock above them sets it.
 *
 * Counts ride inline rather than as corner badges: the strip clips its
 * children so that it can round its own ends, and a badge hung off the corner
 * would be cut in half by it.
 */
function Cell({
  label,
  onOpen,
  tour,
  children,
}: {
  label: string
  onOpen: () => void
  /** What the tutorial calls this cell when it points at it. */
  tour?: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onOpen}
      aria-label={label}
      data-tour={tour}
      className="flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 transition-colors hover:bg-black/5"
    >
      {children}
    </button>
  )
}

/**
 * What the world market is doing, as a division of its own.
 *
 * It used to ride inside the clock, which made the widest cell in the strip
 * wider still. Standing alone it is a dial like the others, and it sits beside
 * the newspaper the news of it arrived in.
 *
 * It reads ±0 rather than going blank when nothing is in force. A dial that
 * disappears leaves a merchant wondering whether the market is quiet or the
 * strip is broken — and it would shift the other cells about every time a
 * card turned.
 */
function MarketCell({ percent, onOpen }: { percent: number; onOpen: () => void }) {
  const { t } = useT()
  const tone = percent === 0 ? 'text-ink-faint' : percent > 0 ? 'text-press' : 'text-rot'
  return (
    <button
      onClick={onOpen}
      aria-label={
        percent === 0
          ? t('game.market.flat')
          : t('game.market.moved', {
              direction: t(percent > 0 ? 'game.market.plus' : 'game.market.minus'),
              percent: Math.abs(percent),
            })
      }
      className={`flex flex-1 items-center justify-center px-2.5 py-2 transition-colors hover:bg-black/5 ${tone}`}
      data-tour="market"
    >
      <span className="tnum text-[13px] leading-none font-bold">
        {percent === 0 ? '±' : percent > 0 ? '+' : '−'}
        {Math.abs(percent)}%
      </span>
    </button>
  )
}

/** Whether sheets are a rail at the side (the `lg` breakpoint) rather than over the map. */
function useWide(): boolean {
  const query = '(min-width: 64rem)'
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(query).matches === true,
  )
  useEffect(() => {
    const list = window.matchMedia?.(query)
    if (!list) return
    const change = () => setWide(list.matches)
    list.addEventListener('change', change)
    return () => list.removeEventListener('change', change)
  }, [])
  return wide
}

/** Counts up whenever the key changes, to trigger a one-off camera move. */
function useFocusNonce(key: string): number {
  const [nonce, setNonce] = useState(0)
  const previous = useRef(key)
  useEffect(() => {
    if (previous.current !== key) {
      previous.current = key
      setNonce((n) => n + 1)
    }
  }, [key])
  return nonce
}

/**
 * The one thing to do next, at the foot of the chart.
 *
 * It no longer places itself: the footer column does that, so that the helm
 * switcher above it and this can never disagree about how far off the bottom
 * edge they sit.
 */
function ActionBar({
  state,
  onRoll,
  onEnd,
  onOpenPort,
  onDraw,
}: {
  state: GameState
  onRoll: () => void
  onEnd: () => void
  onOpenPort: () => void
  onDraw: () => void
}) {
  const { t } = useT()
  const wrap = (children: React.ReactNode) => (
    <div className="pointer-events-auto anim-rise">{children}</div>
  )

  switch (state.phase) {
    case 'roll':
      return wrap(
        <button className="btn btn-primary px-10 py-3 text-lg shadow-xl" onClick={onRoll}>
          {t('game.roll')}
        </button>,
      )

    case 'move':
      return wrap(
        <div className="paper flex items-center gap-3 rounded-xl px-3 py-2 shadow-xl">
          <Die value={state.movement?.rolled ?? 1} size={44} />
          <div className="pr-1">
            <p className="tnum text-lg leading-none font-bold">
              {t('game.moveLeft', { n: state.movement?.remaining ?? 0 })}
            </p>
            <p className="text-ink-soft text-[11px]">{t('game.tapGreen')}</p>
          </div>
        </div>,
      )

    case 'endOfTurn':
      return wrap(
        <button className="btn btn-primary px-8 py-3 text-base shadow-xl" onClick={onEnd}>
          {t('game.endTurn')}
        </button>,
      )

    case 'port':
      return wrap(
        <button className="btn btn-primary px-8 py-3 text-base shadow-xl" onClick={onOpenPort}>
          {t('game.openPort')}
        </button>,
      )

    case 'konjunktur':
      return wrap(
        <button className="btn btn-danger px-8 py-3 text-base shadow-xl" onClick={onDraw}>
          {t('game.drawCard')}
        </button>,
      )

    default:
      return null
  }
}

/**
 * Time left in the season, as the headline of the strip.
 *
 * It has the top row to itself, so the word "Saison" no longer has to stand
 * down on a narrow screen — the row is as wide as the dials beneath it either
 * way, and a bare number wants naming.
 */
function ClockCell({
  state,
  now,
  onOpen,
}: {
  state: GameState
  now: number
  onOpen: () => void
}) {
  const { t } = useT()
  const left = state.endsAt - now
  const closing = left < 15 * 60_000
  return (
    <button
      onClick={onOpen}
      className={`flex w-full items-center justify-center gap-1.5 px-3 py-1.5 transition-colors hover:bg-black/5 ${
        closing ? 'text-rot' : ''
      }`}
      aria-label={t('game.season.aria', { left: durationText(left) })}
      data-tour="season"
    >
      <span className="smallcaps text-[10px]">{t('game.season')}</span>
      <span className="tnum text-base leading-none font-bold">{roughDuration(left)}</span>
    </button>
  )
}

/** The Kegelfigur, as the headline of the strip. Tap for the whole track. */
function RoundCell({
  round,
  total,
  red,
  onOpen,
}: {
  round: number
  total: number
  red: boolean
  onOpen: () => void
}) {
  const { t } = useT()
  return (
    <button
      onClick={onOpen}
      className={`flex w-full items-center justify-center gap-1.5 px-3 py-1.5 transition-colors hover:bg-black/5 ${
        red ? 'text-rot' : ''
      }`}
      aria-label={t('game.round.aria', {
        round,
        total,
        red: red ? t('game.round.redField') : '',
      })}
    >
      {red && <span className="bg-rot h-2.5 w-2.5 shrink-0 rounded-full" aria-hidden />}
      <span className="smallcaps text-[10px]">{t('game.round')}</span>
      <span className="tnum text-base leading-none font-bold">{round}</span>
      <span className="text-ink-faint text-[10px]">/{total}</span>
    </button>
  )
}

/** What the commanded ship is doing right now, and the one thing to do next. */
function RealtimeBar({
  ctx,
  state,
  player,
  now,
  onOpenPort,
  onShowPort,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  now: number
  onOpenPort: () => void
  onShowPort: (portId: string) => void
}) {
  const { t, locale } = useT()
  if (state.phase === 'over') return null

  const voyage = flagship(player).voyage ?? null
  const wrap = (children: React.ReactNode) => (
    <div className="pointer-events-auto anim-rise">{children}</div>
  )

  if (voyage) {
    const eta = arrivalAt(ctx, state, player) ?? now
    const destinationPort = ctx.portsById.get(voyage.destination)
    const destination = destinationPort ? named(destinationPort)[locale] : voyage.destination
    // The course is set but the hatches are still open: say so, or a ship
    // sitting at the quay for two minutes looks like a game that has hung.
    const loading = now < voyage.departsAt
    // A ship at sea leaves nothing to press, and the one thing wanted while it
    // sails is a look at where it is going. So the strip itself is the way
    // there: it moves the plan to the harbour and stops, because opening the
    // harbour of a voyage still under way promises a counter nobody is at yet.
    return wrap(
      <button
        type="button"
        onClick={() => onShowPort(voyage.destination)}
        aria-label={t('game.showOnPlan', { port: destination })}
        className="paper flex items-center gap-3 rounded-xl px-4 py-2.5 text-left shadow-xl transition-colors hover:bg-black/5"
        data-tour="voyage"
      >
        <span className={`text-2xl ${loading ? 'opacity-60' : ''}`} aria-hidden>
          {loading ? '🏗' : '⛴'}
        </span>
        <div>
          <p className="text-sm leading-tight font-semibold">
            {t(loading ? 'game.loading' : 'game.underCourse', { port: destination })}
          </p>
          <p className="text-ink-soft text-[11px]">
            {loading
              ? t('game.castsOff', {
                  when: untilText(voyage.departsAt, now),
                  eta: whenText(eta, locale),
                })
              : t('game.arrivesAt', { eta: whenText(eta, locale) })}
          </p>
        </div>
      </button>,
    )
  }

  return wrap(
    <div className="paper flex items-center gap-3 rounded-xl px-3 py-2 shadow-xl">
      <button className="btn btn-primary" onClick={onOpenPort} data-tour="harbour">
        {t('game.harbour')}
      </button>
      <p className="text-ink-soft max-w-[10rem] text-[11px] leading-snug">
        {t('game.tapAHarbour')}
      </p>
    </div>,
  )
}

/** Local real-time games command several ships from one device. */
function HelmSwitcher({
  players,
  current,
  onPick,
}: {
  players: readonly PlayerState[]
  current: string
  onPick: (id: string) => void
}) {
  return (
    <div className="pointer-events-auto anim-rise max-w-full">
      {/* Zehn Häuser passen nicht nebeneinander auf ein Telefon. */}
      <div className="paper flex max-w-full gap-1 overflow-x-auto rounded-full px-1.5 py-1 shadow-lg">
        {players.map((p) => {
          const color = COLORS[p.colorIndex % COLORS.length]!
          const active = p.id === current
          return (
            <button
              key={p.id}
              onClick={() => onPick(p.id)}
              className={`btn-sm rounded-full px-2.5 text-[11px] ${
                active ? 'text-white' : 'text-ink-soft'
              }`}
              style={active ? { background: color.ink } : undefined}
              aria-pressed={active}
            >
              {p.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function SeasonSheet({
  ctx,
  state,
  you,
  now,
  snap,
  onSnap,
  onSettings,
}: {
  ctx: EngineContext
  state: GameState
  /** The house this device is reading for; its line is marked in the fleet. */
  you: string
  now: number
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  onSettings: () => void
}) {
  const { t, locale } = useT()
  const card = state.marketCardId ? ctx.cardsById.get(state.marketCardId) : null
  const nextTurn = state.marketSince + state.config.realtime.marketIntervalMinutes * 60_000

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('season.title')}
      subtitle={t('season.subtitle', {
        end: clockText(state.endsAt),
        left: durationText(state.endsAt - now),
      })}
    >
      <h3 className="smallcaps text-ink-soft mb-2 text-[11px]">{t('season.worldMarket')}</h3>
      {card ? (
        <KonjunkturSlip card={card} standing />
      ) : (
        <p className="text-ink-faint text-xs italic">{t('season.quiet')}</p>
      )}
      <p className="text-ink-soft mt-3 text-center text-[11px]">
        {t('season.nextQuotation', { when: untilText(nextTurn, now) })}
      </p>

      <h3 className="smallcaps text-ink-soft mt-5 mb-2 text-[11px]">{t('season.fleet')}</h3>
      <ul className="space-y-1.5 text-[12px]">
        {state.players.map((p) => {
          const color = COLORS[p.colorIndex % COLORS.length]!
          const eta = arrivalAt(ctx, state, p)
          const ship = flagship(p)
          const bound = ship.voyage ? ctx.portsById.get(ship.voyage.destination) : null
          const lying = ctx.portsById.get(ship.nodeId)
          const where = ship.voyage
            ? t('season.boundFor', { port: bound ? named(bound)[locale] : '' })
            : t('season.lyingIn', {
                port: lying ? named(lying)[locale] : t('season.atSea'),
              })
          // Ten names down a list, one of them the reader's: worth a mark.
          const yours = p.id === you
          return (
            <li key={p.id} className={`flex items-center gap-2 ${yours ? 'font-semibold' : ''}`}>
              <span
                className={`shrink-0 rounded-full border border-black/30 ${
                  yours ? 'h-3 w-3 ring-1 ring-black/25' : 'h-2.5 w-2.5'
                }`}
                style={{ background: color.ink }}
              />
              <span className="min-w-0 flex-1 truncate">
                {p.name} — <span className="text-ink-soft font-normal">{where}</span>
              </span>
              {eta && <span className="tnum text-ink-faint font-normal">{untilText(eta, now)}</span>}
            </li>
          )
        })}
      </ul>

      {/* Aufgeben steht unter Einstellungen, mit dem Unterschied zwischen
          Weggehen und Aufgeben daneben — hier war beides derselbe Knopf. */}
      <button className="btn mt-6 w-full" onClick={onSettings}>
        {t('season.settings')}
      </button>
    </Sheet>
  )
}

function KontorSheet({
  ctx,
  state,
  player,
  you,
  viewerId,
  onShowPlayer,
  onShowPort,
  now,
  snap,
  onSnap,
}: {
  ctx: EngineContext
  state: GameState
  /** Whose house: one's own, or a rival's looked up from the plan or the list. */
  player: PlayerState
  /** Whether it is the reader's own — only then is there a Wohin? to ask. */
  you: boolean
  viewerId: string | null
  onShowPlayer: (playerId: string) => void
  /** To a harbour's card, from the ones she is passing. */
  onShowPort: (portId: string) => void
  /** The clock the plan is drawn at, for where the ship has got to. */
  now: number
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
}) {
  const { t, num, locale } = useT()
  const [chosen, setTab] = useState<'kasse' | 'wohin'>('kasse')
  const tab = you ? chosen : 'kasse'
  const color = PLAYER_COLORS[player.colorIndex % PLAYER_COLORS.length]!
  const worth = useCountUp(netWorth(player))
  const report = useMemo(() => marketReport(ctx, state, player, 6), [ctx, player])
  // A ship passing a harbour is drawn over it: the harbour is a tap away here.
  const ship = flagship(player)
  const at = ship.hidden ? null : vesselAt(ctx, ship, now)

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={player.name}
      subtitle={playerLabel(player)}
      accent={color.ink}
    >
      {you && (
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: 'kasse', label: t('kontor.tab.cash') },
            { id: 'wohin', label: t('kontor.tab.where') },
          ]}
        />
      )}

      {tab === 'kasse' && (
        <div className="anim-fade" key={player.id}>
          {!you && <Whereabouts ctx={ctx} state={state} player={player} />}
          {at && (
            <Nearby
              ctx={ctx}
              state={state}
              ports={portsNear(ctx, at)}
              ships={shipsNear(ctx, state, at, now, player.id)}
              onShowPort={onShowPort}
              onShowPlayer={onShowPlayer}
            />
          )}
          <dl className="teletype space-y-1 text-[13px]">
            <Row label={t('kontor.cash')} value={formatMoney(player.cash)} />
            <Row label={t('kontor.goodsValue')} value={formatMoney(cargoValue(player))} />
            <hr className="rule my-1.5" />
            <Row label={t('kontor.worth')} value={formatMoney(worth)} strong />
          </dl>

          <h3 className="smallcaps text-ink-soft mt-4 mb-1.5 text-[11px]">
            {t('kontor.hold', { ship: flagship(player).kind.name })}
          </h3>
          <CargoHold ctx={ctx} cargo={flagship(player).cargo} vehicle={flagship(player).kind} size={38} />
          {flagship(player).cargo.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-[12px]">
              {flagship(player).cargo.map((c) => (
                <li key={c.uid} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {(() => {
                      const good = ctx.goodsById.get(c.goodId)
                      return good ? named(good)[locale] : ''
                    })()}
                    {c.damaged && (
                      <span className="text-rot ml-1 text-[11px]">{t('kontor.damaged')}</span>
                    )}
                  </span>
                  <span className="tnum text-ink-soft">{num(c.pricePaid)}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Every house's page lists its orders the same way, one's own
              included: it was the one page that left them out. */}
          {takenAuftraege(player).length > 0 && (
            <>
              <h3 className="smallcaps text-ink-soft mt-4 mb-1.5 flex items-center gap-1.5 text-[11px]">
                <SealGlyph size={14} />
                {t('auftrag.sheet.title')}
              </h3>
              {takenAuftraege(player).map((a) => (
                <p key={a.id} className="text-[13px] leading-snug">
                  <Emph
                    text={t('auftrag.theirs', {
                      good: named(ctx.goodsById.get(a.goodId)!)[locale],
                      port: named(ctx.portsById.get(a.to)!)[locale],
                      when: whenText(a.deadline, locale),
                    })}
                  />
                </p>
              ))}
            </>
          )}

          <h3 className="smallcaps text-ink-soft mt-4 mb-1.5 text-[11px]">
            {t('kontor.standings')}
          </h3>
          <Rangliste
            state={state}
            highlight={player.id}
            selfId={viewerId}
            onPick={onShowPlayer}
          />
        </div>
      )}

      {tab === 'wohin' && <MarketReport ctx={ctx} report={report} cargo={flagship(player).cargo.length} />}
    </Sheet>
  )
}

/** Where a rival's ship is: in which harbour, or bound where and due when. */
function Whereabouts({
  ctx,
  state,
  player,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
}) {
  const { t, locale } = useT()
  const ship = flagship(player)
  const portName = (id: string | null) => (id ? named(ctx.portsById.get(id)!)[locale] : null)
  let text: string
  if (ship.hidden) {
    text = t('kontor.where.unknown')
  } else if (ship.voyage) {
    const due = voyageEndsAt(ctx, state, ship)
    text = t(due ? 'kontor.where.bound' : 'kontor.where.boundNoTime', {
      port: portName(ship.voyage.destination) ?? '',
      when: due ? whenText(due, locale) : '',
    })
  } else {
    const at = portName(portAt(ctx, ship.nodeId))
    text = at ? t('kontor.where.at', { port: at }) : t('kontor.where.atSea')
  }
  return (
    <p className="teletype mb-3 rounded-sm border border-black/15 bg-black/5 px-2.5 py-2 text-[13px]">
      <Emph text={text} />
    </p>
  )
}

function RoundSheet({
  state,
  snap,
  onSnap,
  onSettings,
}: {
  state: GameState
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  onSettings: () => void
}) {
  const { t } = useT()
  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('roundSheet.title', { round: state.round })}
      subtitle={t('roundSheet.subtitle', { total: state.config.totalRounds })}
    >
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: state.config.totalRounds }, (_, i) => {
          const n = i + 1
          const red = state.config.redFields.includes(n)
          const now = state.round === n
          const past = state.round > n
          return (
            <span
              key={n}
              className={`tnum grid h-7 w-7 place-items-center rounded-[2px] border text-[11px] ${
                red ? 'bg-rot border-black/30 text-white' : 'border-black/15 bg-white/50'
              } ${past ? 'opacity-40' : ''} ${now ? 'ring-ink ring-2 ring-offset-1' : ''}`}
            >
              {n}
            </span>
          )
        })}
      </div>
      <button className="btn mt-6 w-full" onClick={onSettings}>
        {t('season.settings')}
      </button>
    </Sheet>
  )
}

/**
 * The red field: turn a card, then be told plainly what it cost or paid.
 *
 * The card alone was not enough. It states a rule in 1950s bank German and the
 * money moves on its own, so a player could be charged a Steuer and never
 * connect the two. Now the card turns over on screen — the motion is what says
 * "this happened to you" — and under it sits the consequence in figures.
 */
function KonjunkturSheet({
  ctx,
  state,
  player,
  snap,
  onSnap,
  onDraw,
}: {
  ctx: EngineContext
  state: GameState
  player: PlayerState
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  onDraw: () => void
}) {
  const { t, locale } = useT()
  const card = state.pendingCard ? ctx.cardsById.get(state.pendingCard.cardId) : null
  const outcome = card
    ? konjunkturOutcome(ctx, player, card, locale, state.config.weatherCatchPercent)
    : null

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('konjunktur.title')}
      subtitle={t('konjunktur.subtitle')}
      footer={
        !card ? (
          <button className="btn btn-primary w-full" onClick={onDraw}>
            {t('konjunktur.draw')}
          </button>
        ) : undefined
      }
    >
      {card ? (
        <div className="flip-scene">
          <div className="anim-flip">
            <KonjunkturSlip card={card} />
          </div>

          {outcome && (
            <div
              className={`anim-rise mt-4 rounded-sm border-l-4 px-3 py-2.5 ${
                outcome.tone === 'gut'
                  ? 'paper-slip border-l-press'
                  : outcome.tone === 'schlecht'
                    ? 'border-l-rot bg-rot/8'
                    : 'paper-card border-l-ink/30'
              }`}
              style={{ animationDelay: '520ms' }}
            >
              <p
                className={`text-[17px] leading-tight font-bold ${
                  outcome.tone === 'gut'
                    ? 'press-dark'
                    : outcome.tone === 'schlecht'
                      ? 'text-rot'
                      : ''
                }`}
              >
                {outcome.headline}
              </p>
              <p className="text-ink-soft mt-1 text-[13px] leading-snug">{outcome.detail}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="paper-slip mx-auto grid h-36 w-60 place-items-center rounded-[2px] shadow-md">
          <span className="smallcaps text-xs tracking-[0.3em] text-black/40">
            {t('konjunktur.deck')}
          </span>
        </div>
      )}
    </Sheet>
  )
}

/**
 * The Schlußabrechnung, with its working shown.
 *
 * The last round runs itself: every ship makes for the nearest harbour and
 * the whole hold goes over the side at once. Showing only the final ranking
 * meant a player watched their cash jump by six figures with no account of
 * where it came from. The closing sales are already emitted as events, so
 * they are laid out here, per house, under the rule that produced them.
 */
function FinalSheet({
  ctx,
  state,
  closing,
  snap,
  onSnap,
  onNew,
  onNews,
  unreadWire,
}: {
  ctx: EngineContext
  state: GameState
  /** Events from the action that ended the game — the whole closing run. */
  closing: readonly GameEvent[]
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  onNew: () => void
  /** To the paper and its telegrams, where the table can still talk. */
  onNews: (() => void) | null
  unreadWire: number
}) {
  const table = useMemo(() => standings(state), [state])

  // What each house sold up at the close, in the order the bank took it.
  const soldUp = useMemo(() => {
    const byPlayer = new Map<string, { goodId: number; price: number; profit: number }[]>()
    for (const e of closing) {
      if (e.type !== 'sold' || e.kind !== 'schluss') continue
      const rows = byPlayer.get(e.playerId) ?? []
      rows.push({ goodId: e.goodId, price: e.price, profit: e.profit })
      byPlayer.set(e.playerId, rows)
    }
    return byPlayer
  }, [closing])

  const { t, tn, num, locale } = useT()
  const anySales = soldUp.size > 0

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('final.title')}
      subtitle={t('final.subtitle')}
      footer={
        <div className="flex gap-2">
          {onNews && (
            <button
              className="btn relative flex-1"
              onClick={onNews}
              aria-label={
                unreadWire > 0
                  ? `${t('final.talk')}, ${tn('strip.wire', unreadWire)}`
                  : t('final.talk')
              }
            >
              {t('final.talk')}
              {unreadWire > 0 && (
                <span className="bg-rot tnum ml-1.5 rounded-full px-1.5 text-[10px] leading-[1.5] font-bold text-white">
                  {unreadWire > 99 ? '99+' : unreadWire}
                </span>
              )}
            </button>
          )}
          <button className="btn btn-primary flex-1" onClick={onNew}>
            {t('final.newGame')}
          </button>
        </div>
      }
    >
      <div className="paper-slip mb-3 rounded-sm px-3 py-2.5">
        <p className="text-press text-[13px] leading-snug">
          <Emph strong="press-dark font-bold" text={t('final.explainer')} />
        </p>
      </div>

      <ol className="stagger space-y-2">
        {table.map((row) => {
          const rows = soldUp.get(row.player.id) ?? []
          const takings = rows.reduce((sum, r) => sum + r.price, 0)
          return (
            <li key={row.player.id} className="paper-card rounded-sm p-2.5">
              <div className="flex items-center gap-3">
                <span className="display w-6 text-center text-xl">{row.rank}</span>
                <Portrait traits={row.player.persona.portrait} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{row.player.name}</p>
                  <p className="text-ink-soft truncate text-[11px]">{playerLabel(row.player)}</p>
                </div>
                <span className="tnum text-sm font-bold">{formatMoney(row.worth)}</span>
              </div>

              {rows.length > 0 && (
                <ul className="mt-2 space-y-0.5 border-t border-black/10 pt-1.5 text-[12px]">
                  {rows.map((r, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate">
                        {(() => {
                          const good = ctx.goodsById.get(r.goodId)
                          return good ? named(good)[locale] : `${r.goodId}`
                        })()}
                      </span>
                      <span className="tnum">{num(r.price)}</span>
                      <span
                        className={`tnum w-20 text-right ${r.profit >= 0 ? 'text-press' : 'text-rot'}`}
                      >
                        {r.profit >= 0 ? '+' : '−'}
                        {num(Math.abs(r.profit))}
                      </span>
                    </li>
                  ))}
                  <li className="flex items-baseline justify-between gap-2 border-t border-black/10 pt-1 font-bold">
                    <span className="smallcaps text-[11px]">{t('final.closingSale')}</span>
                    <span className="tnum">{num(takings)}</span>
                    <span className="w-20" />
                  </li>
                </ul>
              )}

              {anySales && rows.length === 0 && (
                <p className="text-ink-soft mt-1.5 border-t border-black/10 pt-1.5 text-[12px]">
                  {t('final.emptyHold')}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}

/**
 * The Börsenblatt: everything that has happened, newest first.
 *
 * This is the same log that used to hide behind the Kontor's third tab, but
 * read as a newspaper rather than a debug trace — larger type, the round
 * headings standing clear of the entries under them, and anything that
 * arrived since the last look ruled off down the left. Money moves in this
 * game without the player touching anything, and the only honest fix for
 * "what just happened to my cash" is somewhere that says so.
 */
function NewsSheet({
  log,
  players,
  /** Real-time play divides the paper by the day and stamps every entry. */
  realtime,
  now,
  sinceId,
  isNews,
  snap,
  onSnap,
  onSend,
}: {
  log: LogLine[]
  readonly players: readonly PlayerState[]
  realtime: boolean
  now: number
  /** Entries above this id are new since the sheet was last opened. */
  sinceId: number
  /** Whether an entry is news to whoever is holding this device. */
  isNews: (line: LogLine) => boolean
  snap: SheetSnap
  onSnap: (s: SheetSnap) => void
  /** Null where there is nobody to telegraph, and the form stays away. */
  onSend: ((text: string) => void) | null
}) {
  /** Null reads the whole paper; otherwise one house's column, or the wire. */
  const [only, setOnly] = useState<Column>(null)

  /** Every telegram, for the chip and the count beside it. */
  const wire = useMemo(() => log.filter(onTheWire), [log])

  /*
   * A filter shows what it names and nothing else. A house's column is that
   * house's doing — its trades, its courses, its telegrams, the weather that
   * found its ship — and the wire is the telegrams. World news stays in the
   * whole paper: it used to ride along in every column as "scaffolding", and
   * a player who asked for one house read it as the filter not working.
   *
   * The round headings are kept in both, because round play groups the paper
   * by them. They are not drawn as entries, and a round the filter leaves
   * empty drops out by itself.
   */
  const shown = useMemo(() => {
    if (!only) return log
    const wanted =
      only.kind === 'telegramm'
        ? onTheWire
        : (l: LogLine) => l.who.includes(only.id)
    return log.filter((l) => l.kind === 'roundStarted' || wanted(l))
  }, [log, only])
  // Dieselbe Frage wie beim Zettel oben: die goldene Marke steht genau an
  // dem, was der Zähler auch gezählt hätte.
  const unseen = (l: LogLine) => l.id > sinceId && isNews(l)
  const fresh = shown.filter(unseen).length
  // The clock is redrawn every second; the headings only ever change at
  // midnight, so they are grouped against the day rather than the instant.
  const today = new Date(now).setHours(0, 0, 0, 0)
  const { t, tn, locale } = useT()
  const rounds = useMemo(
    () => (realtime ? groupByDay(shown, today, locale) : groupByRound(shown, locale)),
    [shown, realtime, today, locale],
  )
  const house =
    only?.kind === 'haus' ? (players.find((p) => p.id === only.id)?.name ?? null) : null
  const onWire = only?.kind === 'telegramm'

  // The current round is the one you came to read; older ones fold away so a
  // fifty-round game does not become a scroll to nowhere.
  const [openRounds, setOpenRounds] = useState<Record<string, boolean>>({})
  const isOpen = (key: string, first: boolean) => openRounds[key] ?? first

  return (
    <Sheet
      snap={snap}
      onSnap={onSnap}
      title={t('news.title')}
      subtitle={
        log.length === 0
          ? t('news.empty')
          : onWire
            ? tn('news.wire', wire.length, { total: tn('news.count', log.length) })
            : house
              ? t('news.aboutHouse', {
                  n: shown.filter((l) => l.kind !== 'roundStarted').length,
                  name: house,
                  total: log.length,
                })
              : fresh > 0
                ? t('news.fresh', { n: fresh, total: log.length })
                : tn('news.count', log.length)
      }
    >
      {onSend && <TelegramForm onSend={onSend} />}

      {/* Die Spalten des Blattes: das ganze Blatt oder ein Haus. Bei einem
          einzigen Mitspieler gibt es nichts auseinanderzuhalten. */}
      {players.length > 1 && log.length > 0 && (
        <div
          className="-mx-1 mb-2.5 flex gap-1 overflow-x-auto px-1 pb-1"
          role="group"
          aria-label={t('news.filter')}
        >
          <FilterChip label={t('news.all')} active={only === null} onPick={() => setOnly(null)} />
          {/* Der Draht steht gleich hinter „Alle" und nicht am Ende der Reihe:
              die Reihe scrollt, und wer die Nachrichten aufschlägt, um zu
              lesen was die anderen geschrieben haben, soll nicht erst an vier
              Häusern vorbeiwischen. Er erscheint nur, wenn tatsächlich
              telegrafiert wurde — ein Filter auf nichts ist eine Sackgasse. */}
          {wire.length > 0 && (
            <FilterChip
              label={t('news.telegrams')}
              active={onWire}
              onPick={() => setOnly(onWire ? null : { kind: 'telegramm' })}
            />
          )}
          {players.map((p) => (
            <FilterChip
              key={p.id}
              label={p.name}
              ink={PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length]!.ink}
              active={only?.kind === 'haus' && only.id === p.id}
              onPick={() =>
                setOnly(
                  only?.kind === 'haus' && only.id === p.id ? null : { kind: 'haus', id: p.id },
                )
              }
            />
          ))}
        </div>
      )}

      {log.length === 0 ? (
        <p className="text-ink-soft py-6 text-center text-[13px]">{t('news.nothingYet')}</p>
      ) : rounds.length === 0 ? (
        <p className="text-ink-soft py-6 text-center text-[13px]">
          {onWire
            ? t('news.nothingOnWire')
            : t('news.nothingAbout', { name: house ?? '' })}
        </p>
      ) : (
        <div className="space-y-2">
          {rounds.map((group, i) => {
            const open = isOpen(group.key, i === 0)
            const neu = group.lines.filter(unseen).length
            return (
              <section key={group.key}>
                <button
                  type="button"
                  className="focusable flex w-full items-center gap-2 border-b border-black/10 py-1 text-left"
                  onClick={() => setOpenRounds((o) => ({ ...o, [group.key]: !open }))}
                  aria-expanded={open}
                >
                  <span
                    className={`text-ink-soft shrink-0 text-[10px] transition-transform ${open ? 'rotate-90' : ''}`}
                    aria-hidden
                  >
                    ▶
                  </span>
                  <span className="smallcaps flex-1 text-[11px] tracking-[0.2em]">
                    {group.title}
                  </span>
                  {neu > 0 && (
                    <span className="bg-gold/25 rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                      {t('news.newCount', { n: neu })}
                    </span>
                  )}
                  <span className="text-ink-faint tnum text-[10px]">{group.lines.length}</span>
                </button>

                {open && (
                  <ol className="anim-fade mt-0.5 space-y-px">
                    {group.lines.map((line) => {
                      // Ein Telegramm ist das einzige, was ein Mensch in dieses
                      // Blatt schreibt — der Rest ist Buchhaltung. Es bekommt
                      // den Namen des Absenders in der Farbe seines Hauses und
                      // den Randstrich dazu, damit die Stimme am Draht sich vom
                      // Rechnungswesen unterscheidet, auch wenn man das Blatt
                      // nur überfliegt.
                      const house = line.cause
                        ? (players.find((p) => p.id === line.cause) ?? null)
                        : null
                      const wire = line.kind === 'telegramm' ? house : null
                      const ink =
                        house && (wire || line.kind === 'playerJoined')
                          ? PLAYER_COLORS[house.colorIndex % PLAYER_COLORS.length]!.ink
                          : null
                      // Ein Aushang am offenen Brett kommt auch über den
                      // Draht, nur von einem Befrachter statt von einem Haus:
                      // sein Strich ist weiß, wie seine Flagge auf der Karte.
                      const bar =
                        ink ?? (line.kind === 'auftragAusgeschrieben' ? OPEN_NOTICE_INK : null)
                      return (
                        <li
                          key={line.id}
                          className={`flex gap-2 border-l-2 pl-2 ${
                            bar
                              ? !ink && unseen(line)
                                ? 'bg-gold/10'
                                : ''
                              : unseen(line)
                                ? 'border-gold'
                                : 'border-transparent'
                          }`}
                          style={
                            bar
                              ? {
                                  borderColor: bar,
                                  // Ungelesenes liegt zusätzlich auf getöntem
                                  // Papier: die Farbe sagt, wer, der Ton, daß
                                  // es noch niemand gelesen hat.
                                  ...(ink && unseen(line) ? { backgroundColor: `${ink}14` } : {}),
                                }
                              : undefined
                          }
                        >
                          {/* Die Uhrzeit nur dort, wo eine Uhr läuft. */}
                          {realtime && (
                            <span className="tnum text-ink-faint shrink-0 py-0.5 text-[11px] leading-snug">
                              {clockText(line.at)}
                            </span>
                          )}
                          <p
                            className={`min-w-0 flex-1 py-0.5 text-[13px] leading-snug ${
                              line.tone === 'gut'
                                ? 'text-press'
                                : line.tone === 'schlecht'
                                  ? 'text-rot'
                                  : line.tone === 'wichtig'
                                    ? 'font-semibold'
                                    : ''
                            }`}
                          >
                            {wire ? (
                              // The sender's words stand as typed: a *word*
                              // between stars is what was sent, not emphasis.
                              t('news.wires', { name: `*${wire.name}*`, text: '\u0000' })
                                .split('\u0000')
                                .map((part, i) => (
                                  <Fragment key={i}>
                                    {i > 0 && line.text}
                                    <Emph text={part} strong="font-bold" strongStyle={{ color: ink! }} />
                                  </Fragment>
                                ))
                            ) : line.kind === 'telegramm' ? (
                              line.text
                            ) : (
                              // Ausgezeichnete Wörter tragen die Farbe des
                              // Hauses, um das es geht — heute ist das der
                              // Name eines Nachzüglers.
                              <Emph
                                text={line.text}
                                {...(ink ? { strong: 'font-bold', strongStyle: { color: ink } } : {})}
                              />
                            )}
                          </p>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </section>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}

/** Worauf das Blatt eingeengt ist: gar nicht, auf ein Haus, oder auf den Draht. */
/**
 * What comes over the wire: the houses' telegrams, and the open board's
 * notices, which a shipper sends to every house at once and which are a
 * race — so they earn the red figure as well.
 */
function onTheWire(l: LogLine): boolean {
  return l.kind === 'telegramm' || l.kind === 'auftragAusgeschrieben'
}

type Column = null | { readonly kind: 'haus'; readonly id: string } | { readonly kind: 'telegramm' }

/**
 * One column of the Börsenblatt: everything, or one house.
 *
 * Carries the house's own colour, which is the same seal it wears on the
 * plan, in the HUD and on its course — so picking a column out of the row
 * needs no reading.
 */
function FilterChip({
  label,
  ink,
  active,
  onPick,
}: {
  label: string
  ink?: string
  active: boolean
  onPick: () => void
}) {
  return (
    <button
      onClick={onPick}
      aria-pressed={active}
      className={`btn-sm flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] transition ${
        active
          ? 'border-transparent text-white'
          : 'border-black/20 text-ink-soft hover:bg-black/5'
      }`}
      style={active ? { background: ink ?? 'var(--color-ink)' } : undefined}
    >
      {ink && (
        <span
          className="h-2 w-2 shrink-0 rounded-full border border-black/25"
          style={{ background: active ? '#ffffff' : ink }}
          aria-hidden
        />
      )}
      <span className="max-w-[7rem] truncate">{label}</span>
    </button>
  )
}

interface NewsGroup {
  key: string
  title: string
  lines: LogLine[]
}

/**
 * Fold the flat log into one section per day.
 *
 * What the round track does for a game of throws, the calendar does for one
 * that runs on real hours: a real-time season has no rounds at all, so the
 * journal used to arrive as a single undivided heap headed "Laufende Runde".
 *
 * The log already runs newest first, so the days do too.
 */
function groupByDay(log: LogLine[], now: number, locale: Locale): NewsGroup[] {
  const groups: NewsGroup[] = []
  for (const line of log) {
    const key = dayKey(line.at)
    let group = groups.at(-1)
    if (!group || group.key !== key) {
      group = { key, title: dayTitle(line.at, now, locale), lines: [] }
      groups.push(group)
    }
    group.lines.push(line)
  }
  return groups
}

const dayKey = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * "Heute", "Gestern", or the day written out.
 *
 * A season is a day or two long, so nearly every heading is one of the first
 * two — and a date is a poor thing to have to work out when the answer is
 * "an hour ago".
 */
function dayTitle(at: number, now: number, locale: Locale): string {
  if (dayKey(at) === dayKey(now)) return translate(locale, 'news.today')
  if (dayKey(at) === dayKey(now - 86_400_000)) return translate(locale, 'news.yesterday')
  return new Date(at).toLocaleDateString(bcp47(locale), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

/**
 * Fold the flat log into one section per round.
 *
 * The log runs newest first, and a "Runde N" line is written when that round
 * opens — so in this order a round's heading arrives *after* the entries that
 * belong to it. Anything above the first heading is the round in progress.
 *
 * A heading used to be spotted by matching the words "Runde N" against the
 * entry's own text, which worked exactly as long as there was one language to
 * match. The entry already says what it is, so it is asked instead.
 */
function groupByRound(log: LogLine[], locale: Locale): NewsGroup[] {
  const groups: { key: string; title: string; lines: LogLine[] }[] = []
  let pending: LogLine[] = []

  for (const line of log) {
    if (line.kind === 'roundStarted') {
      groups.push({ key: `r${line.id}`, title: line.text.replace(/\.$/, ''), lines: pending })
      pending = []
    } else {
      pending.push(line)
    }
  }
  if (pending.length > 0) {
    groups.unshift({ key: 'laufend', title: translate(locale, 'news.currentRound'), lines: pending })
  }
  return groups.filter((g) => g.lines.length > 0)
}

/**
 * Who is winning, in order, with the places written out.
 *
 * The Kontor used to list only the other houses, unsorted, so working out
 * where you stood meant reading every figure and doing the comparison in your
 * head. The placing is the question players actually ask; the money is the
 * footnote. Shown small in the Kontor and large at the Schlußabrechnung, but
 * from one component so the two can never fall out of step.
 */
function Rangliste({
  state,
  highlight,
  size = 'klein',
  onPick,
  selfId,
}: {
  state: GameState
  /** Draws this house's row out of the list — normally the one reading it. */
  highlight?: string
  /** The reader's own house, marked "you", where that is not the one drawn out. */
  selfId?: string | null
  size?: 'klein' | 'gross'
  /** A tap on a house opens its page. */
  onPick?: (playerId: string) => void
}) {
  const { t, num } = useT()
  const table = useMemo(() => standings(state), [state])
  const gross = size === 'gross'

  return (
    <ol className={gross ? 'stagger space-y-2' : 'space-y-0.5'}>
      {table.map((row) => {
        const color = PLAYER_COLORS[row.player.colorIndex % PLAYER_COLORS.length]!
        const you = row.player.id === highlight
        const cls = `flex w-full items-center gap-2 rounded-sm text-left ${
          gross ? 'paper-card p-2.5' : `px-1.5 py-1 ${you ? 'bg-ink/8' : ''}`
        }`
        const content = (
          <>
            <span
              className={`tnum shrink-0 text-right ${
                gross ? 'display w-6 text-xl' : 'w-4 text-[13px] font-bold'
              }`}
            >
              {row.rank}.
            </span>
            {/* Das Bildnis statt des Farbpunkts: der Punkt sagte, welche von
                zehn Farben, aber nicht, wer darunter fährt — und die Gesichter
                der Mitspieler bekam man sonst nirgends zu sehen. Der Ring hält
                die Farbe fest, damit die Zuordnung zum Schiff auf dem Plan
                bleibt. */}
            <PortraitRing
              traits={row.player.persona.portrait}
              ink={color.ink}
              size={gross ? 40 : 24}
            />
            <div className="min-w-0 flex-1">
              <p
                className={`truncate ${
                  gross ? 'text-sm font-semibold' : `text-[13px] ${you ? 'font-bold' : ''}`
                }`}
              >
                {row.player.name}
                {row.player.id === (selfId ?? highlight) && !gross && (
                  <span className="text-ink-soft font-normal">{t('kontor.you')}</span>
                )}
              </p>
              {gross && (
                <p className="text-ink-soft truncate text-[11px]">{playerLabel(row.player)}</p>
              )}
            </div>
            <span className={`tnum font-bold ${gross ? 'text-sm' : 'text-[13px]'}`}>
              {gross ? formatMoney(row.worth) : num(row.worth)}
            </span>
          </>
        )
        return (
          <li key={row.player.id}>
            {onPick ? (
              <button
                type="button"
                className={`focusable hover:bg-ink/5 ${cls}`}
                onClick={() => onPick(row.player.id)}
              >
                {content}
              </button>
            ) : (
              <div className={cls}>{content}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="smallcaps text-ink-soft">{label}</dt>
      <dd className={`tnum ${strong ? 'font-bold' : ''}`}>{value}</dd>
    </div>
  )
}
