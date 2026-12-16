import { useEffect } from 'react'
import { PACK_ENTRIES, packById, DEFAULT_PACK_ID } from '@content/packs'
import { REGELSTAND } from '@engine/regeln'
import type { GameState } from '@engine/state'
import type { RuleConfig } from '@engine/types'
import type { MsgKey } from '@i18n'
import type { Vars } from '@i18n/t'
import { useGame } from '@app/store'
import { closeHandbook, startTour, useHelp } from '@app/help'
import { useT, type Translate } from '@app/locale'
import { Emph } from './Emph'
import { GuidePortrait, GuideWire, Stop } from './Guide'

/**
 * Die Spielanleitung: what a merchant needs to know, on one page.
 *
 * Not the rulebook — `rules.md` is that, and nobody playing on a phone wants
 * it. This is the handful of facts the interface cannot show in place, set
 * as dispatches from the Kapitän: his line on top for the flavour, the rule
 * beneath in plain sentences for the reading.
 *
 * Opened at a table it describes that table — its way of sailing, its deck,
 * its edition of the rules, with the figures it is actually played at.
 * Opened from the title page it describes a new table at the current rules,
 * and both ways of sailing, since none has been chosen yet.
 */
export function Handbook() {
  const open = useHelp((s) => s.handbook)
  if (!open) return null
  return <HandbookPage />
}

interface Line {
  readonly key: MsgKey
  readonly vars?: Vars
}

interface Section {
  readonly id: string
  readonly title: MsgKey
  readonly quip: MsgKey
  readonly lines: readonly Line[]
  /** A table of terms in place of, or after, the lines. */
  readonly terms?: boolean
}

function sectionsFor(
  config: RuleConfig,
  atTable: boolean,
  money: (n: number) => string,
  t: Translate['t'],
  num: (n: number) => string,
) {
  const realtime = config.travel === 'echtzeit'
  // What a port call costs in time, for the standard steamer: the figure that
  // makes one long course worth more than three short ones.
  const minutes = (config.realtime.portCallPips ?? 0) * config.realtime.minutesPerPip
  const span = (m: number) =>
    m < 1 ? t('time.seconds', { n: num(Math.round(m * 60)) }) : t('time.minutes', { n: num(Math.round(m)) })
  const loading = {
    pips: num(config.realtime.portCallPips ?? 0),
    duration: span(minutes),
    pace: atTable
      ? t('hb.realtime.loading.here')
      : t('hb.realtime.loading.default', { pace: span(config.realtime.minutesPerPip) }),
  }
  const percent = (rate: number) => Math.round(rate * 100)
  const both = !atTable
  const sections: Section[] = [
    {
      id: 'aim',
      title: 'hb.aim.title',
      quip: 'hb.aim.quip',
      lines: [
        { key: 'hb.aim.1' },
        { key: 'hb.aim.2', vars: { capital: money(config.startingCapital) } },
        { key: 'hb.aim.3' },
      ],
    },
    {
      id: 'buy',
      title: 'hb.buy.title',
      quip: 'hb.buy.quip',
      lines: [
        ...(realtime || both ? [{ key: 'hb.buy.1' as const }] : []),
        { key: 'hb.buy.2' },
        {
          key: 'hb.buy.3',
          vars: { n: config.maxPurchasesPerPort, copies: config.cardCopiesPerGood },
        },
        { key: 'hb.buy.4', vars: { distress: percent(config.distressSaleRate) } },
      ],
    },
    {
      id: 'sell',
      title: 'hb.sell.title',
      quip: 'hb.sell.quip',
      lines: [
        { key: 'hb.sell.1' },
        { key: 'hb.sell.2', vars: { glut: percent(config.localGlutSaleRate) } },
        { key: 'hb.sell.3', vars: { damaged: percent(config.damagedSaleRate) } },
        { key: 'hb.sell.4' },
      ],
    },
  ]
  if (realtime || both) {
    sections.push({
      id: 'realtime',
      title: 'hb.realtime.title',
      quip: 'hb.realtime.quip',
      lines: [
        { key: 'hb.realtime.1' },
        { key: 'hb.realtime.2' },
        { key: 'hb.realtime.loading', vars: loading },
        { key: 'hb.realtime.3' },
        ...(config.turnInPort ? [{ key: 'hb.realtime.turn' as const }] : []),
        { key: 'hb.realtime.4' },
      ],
    })
  }
  if (!realtime || both) {
    sections.push({
      id: 'dice',
      title: 'hb.dice.title',
      quip: 'hb.dice.quip',
      lines: [
        { key: 'hb.dice.1' },
        { key: 'hb.dice.2' },
        { key: 'hb.dice.3', vars: { collision: percent(config.collisionDamageRate) } },
        { key: 'hb.dice.4' },
        { key: 'hb.dice.5', vars: { rounds: config.totalRounds } },
      ],
    })
  }
  const extended = config.konjunkturMode === 'erweitert' || both
  sections.push({
    id: 'market',
    title: 'hb.market.title',
    quip: 'hb.market.quip',
    lines: [
      { key: 'hb.market.1' },
      { key: 'hb.market.2' },
      ...(realtime || both ? [{ key: 'hb.market.realtime' as const }] : []),
      ...(extended ? [{ key: 'hb.market.extended' as const }] : []),
      ...(extended && config.loadRiskPercentPerLot > 0 ? [{ key: 'hb.market.load' as const }] : []),
    ],
  })
  if (config.auftraege || both) {
    sections.push({
      id: 'orders',
      title: 'hb.orders.title',
      quip: 'hb.orders.quip',
      lines: [
        { key: 'hb.orders.1' },
        { key: 'hb.orders.2' },
        { key: 'hb.orders.3', vars: { penalty: 25 } },
        ...(config.autoDeliver ? [{ key: 'hb.orders.auto' as const }] : []),
        ...(config.manyOrders ? [{ key: 'hb.orders.many' as const }] : []),
      ],
    })
  }
  // Only at a table that sails more than one ship a house: the yards are not
  // part of a new game, so the title page does not advertise them.
  if (config.maxFleetSize > 1) {
    sections.push({
      id: 'fleet',
      title: 'hb.fleet.title',
      quip: 'hb.fleet.quip',
      lines: [
        { key: 'hb.fleet.1', vars: { n: config.maxFleetSize } },
        { key: 'hb.fleet.2' },
      ],
    })
  }
  sections.push(
    {
      id: 'house',
      title: 'hb.house.title',
      quip: 'hb.house.quip',
      lines: [
        { key: 'hb.house.1' },
        { key: 'hb.house.2' },
        { key: 'hb.house.3' },
        { key: 'hb.house.4' },
      ],
    },
    {
      id: 'table',
      title: 'hb.table.title',
      quip: 'hb.table.quip',
      lines: atTable
        ? [{ key: 'hb.table.editionNote' }]
        : [{ key: 'hb.table.current', vars: { n: REGELSTAND } }],
      terms: atTable,
    },
  )
  return sections
}

function HandbookPage() {
  const state = useGame((s) => s.state)
  const practice = useGame((s) => s.practice)
  const { t, money, num } = useT()
  const atTable = state !== null
  const config = state?.config ?? packById(DEFAULT_PACK_ID).config
  const sections = sectionsFor(config, atTable, money, t, num)

  // Escape closes, as it does every sheet in the game.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeHandbook()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="board-shell anim-fade fixed inset-0 z-[60] overflow-y-auto px-3"
      style={{ paddingTop: 'calc(var(--safe-t, 0px) + 0.75rem)', paddingBottom: '2rem' }}
      role="dialog"
      aria-modal="true"
      aria-label={t('hb.title')}
    >
      <div className="paper anim-rise mx-auto max-w-xl rounded-lg px-4 pt-4 pb-6 shadow-2xl sm:px-6">
        <header className="flex items-start gap-3">
          <GuidePortrait size={64} />
          <div className="min-w-0 flex-1">
            <p className="smallcaps text-ink-soft text-[11px]">{t('hb.subtitle')}</p>
            <h1 className="display letterpress text-3xl leading-tight">{t('hb.title')}</h1>
          </div>
          <button type="button" className="btn shrink-0" onClick={closeHandbook}>
            {t('hb.close')}
          </button>
        </header>
        <hr className="rule-double my-3" />

        <GuideWire text={t('hb.greeting')} />

        {!practice && (
          <div className="paper-card mt-3 rounded-md p-3">
            <p className="display text-lg leading-tight">{t('tour.title')}</p>
            <p className="text-ink-soft mt-1 text-[13px] leading-snug">{t('tour.blurb')}</p>
            {state && (
              <p className="text-ink-faint mt-1 text-[12px] leading-snug italic">{t('tour.fromGame')}</p>
            )}
            <button type="button" className="btn btn-primary mt-2.5 w-full" onClick={startTour}>
              {t('tour.start')}
            </button>
          </div>
        )}

        <nav className="mt-4 flex flex-wrap items-center gap-1.5" aria-label={t('hb.contents')}>
          <span className="smallcaps text-ink-soft mr-0.5 text-[11px]">{t('hb.contents')}</span>
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#hb-${s.id}`}
              onClick={(e) => {
                e.preventDefault()
                document.getElementById(`hb-${s.id}`)?.scrollIntoView({ behavior: 'smooth' })
              }}
              className="flex min-h-7 items-center rounded-full border border-black/20 px-2 text-[12px]"
            >
              {t(s.title)}
            </a>
          ))}
        </nav>

        {sections.map((s, i) => (
          <section key={s.id} id={`hb-${s.id}`} className="mt-6 scroll-mt-4">
            <p className="smallcaps text-ink-soft text-[10px] tracking-[0.25em]">
              {t('hb.depesche', { n: i + 1 })}
            </p>
            <h2 className="display text-xl leading-tight">{t(s.title)}</h2>
            <p className="text-ink-soft mt-1 text-[14px] leading-snug italic">
              „{t(s.quip)}“{'\u00a0'}<Stop />
            </p>
            {s.terms && state && <Terms state={state} />}
            <ul className="mt-2 space-y-1.5 text-[14px] leading-snug">
              {s.lines.map((line) => (
                <li key={line.key} className="flex gap-2">
                  <span className="text-ink-faint shrink-0" aria-hidden>
                    —
                  </span>
                  <span>
                    <Emph text={t(line.key, line.vars)} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <button type="button" className="btn mt-8 w-full" onClick={closeHandbook}>
          {t('hb.close')}
        </button>
      </div>
    </div>
  )
}

/** The terms this table was set at, in the setup screen's own words. */
function Terms({ state }: { state: GameState }) {
  const { t, tn, money, num, locale } = useT()
  const c = state.config
  const realtime = c.travel === 'echtzeit'
  const pack = PACK_ENTRIES.find((p) => p.id === state.packId)
  const pace = c.realtime.minutesPerPip
  const rows: [string, string][] = [
    ...(pack ? [[t('setup.field.plan'), pack.label[locale]] as [string, string]] : []),
    [t('setup.field.travel'), t(realtime ? 'setup.travel.realtime' : 'setup.travel.dice')],
    ...((realtime
      ? [
          [
            t('setup.field.pace'),
            pace < 1
              ? t('hb.table.pace', { n: num(Math.round(pace * 60)) })
              : t('setup.minutes', { n: num(pace) }),
          ],
          [t('setup.field.season'), tn('setup.hours', c.realtime.durationHours)],
        ]
      : [[t('setup.field.rounds'), num(c.totalRounds)]]) as [string, string][]),
    [t('setup.field.capital'), money(c.startingCapital)],
    [t('setup.field.ships'), num(c.maxFleetSize)],
    [t('setup.field.supply'), t(c.angebot === 'zufaellig' ? 'setup.supply.random' : 'setup.supply.fixed')],
    [t('setup.field.prices'), t(c.preise === 'entfernung' ? 'setup.prices.distance' : 'setup.prices.fixed')],
    [
      t('setup.field.market'),
      t(c.konjunkturMode === 'erweitert' ? 'setup.konjunktur.extended' : 'setup.konjunktur.classic'),
    ],
    ...(realtime
      ? [
          [
            t('setup.auftraege'),
            t(c.auftraege ? 'setup.auftraege.on' : 'setup.auftraege.off'),
          ] as [string, string],
        ]
      : []),
    [t('hb.table.edition'), t('hb.table.editionValue', { n: c.regeln })],
  ]
  return (
    <dl className="teletype mt-2 rounded-sm border border-black/15 bg-black/5 px-2.5 py-2 text-[13px]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 py-0.5">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="text-right font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
