// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGame } from './store'
import { hasSeatAt, rememberedTable } from './net'
import { legalSteps } from '@engine/selectors'
import { REGELSTAND } from '@engine/regeln'
import { openingActions } from '@engine/setup'
import { exportsAt } from '@engine/market'
import { flagship, type Frachtauftrag } from '@engine/state'

/**
 * Staying logged in.
 *
 * The complaint this covers: every time the site was reopened the player was
 * back at the title page, and had to type the code and a name again to get
 * into a game that was still running. Worse in the installed app, where
 * closing it is the normal thing to do — and while they were off the game
 * screen nothing could tell them a ship had arrived.
 *
 * The seat token was already being kept, which is why *any* name got you back
 * into your own house. What was missing was the code beside it.
 */

/** A socket that never connects, so a join is testable without a server. */
class DeadSocket {
  static readonly OPEN = 1
  readyState = 0
  addEventListener(): void {}
  send(): void {}
  close(): void {}
}

const originalSocket = globalThis.WebSocket

beforeEach(() => {
  ;(globalThis as { WebSocket: unknown }).WebSocket = DeadSocket
  localStorage.clear()
  useGame.getState().abandon()
})

afterEach(() => {
  ;(globalThis as { WebSocket: unknown }).WebSocket = originalSocket
  useGame.getState().abandon()
  localStorage.clear()
})

describe('coming back to a table', () => {
  it('writes the table down when joining one', () => {
    useGame.getState().join('WZUH', 'Tobias', 'm')
    expect(rememberedTable()).toMatchObject({ code: 'WZUH', name: 'Tobias', gender: 'm' })
  })

  it('walks back in on its own next time the app starts', () => {
    useGame.getState().join('WZUH', 'Tobias')
    // What a reload does: the store is fresh, localStorage is not.
    useGame.getState().leave()
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ code: 'WZUH', name: 'Tobias' }))

    expect(useGame.getState().net).toBeNull()
    expect(useGame.getState().restore()).toBe(true)
    expect(useGame.getState().net?.code).toBe('WZUH')
  })

  it('tries again when a line hangs half-open instead of opening', () => {
    // Begun just as the phone put the app away, a socket can read as
    // connecting for minutes; nothing else retries a line still trying.
    let made = 0
    class HangingSocket extends DeadSocket {
      constructor() {
        super()
        made++
      }
    }
    ;(globalThis as { WebSocket: unknown }).WebSocket = HangingSocket
    vi.useFakeTimers()
    try {
      useGame.getState().join('WZUH', 'Tobias')
      expect(made).toBe(1)
      vi.advanceTimersByTime(10_000)
      expect(made).toBe(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('goes to the title page when no table is remembered', () => {
    expect(useGame.getState().restore()).toBe(false)
    expect(useGame.getState().net).toBeNull()
  })

  it('survives a table written by an older or broken build', () => {
    localStorage.setItem('vkzk.tisch.v1', '{ not json')
    expect(useGame.getState().restore()).toBe(false)
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ name: 'niemand' }))
    expect(useGame.getState().restore()).toBe(false)
  })
})

/**
 * Being turned away from a table.
 *
 * A party opened "nur zu Beginn" answers a latecomer with a refusal and no
 * log. The client stored the reason in `notice` and drew nothing with it, so
 * the screen went on saying "Die Leitung wird gelegt …" for ever — and since
 * the code is written down before the socket is even open, restarting the app
 * walked straight back into the same silence.
 */
describe('a table that will not have us', () => {
  /** A socket the test can speak through, in both directions. */
  class TalkingSocket {
    static readonly OPEN = 1
    static last: TalkingSocket | null = null
    static made = 0
    readyState = TalkingSocket.OPEN
    closed = false
    sent: string[] = []
    private listeners = new Map<string, ((e: unknown) => void)[]>()

    constructor() {
      TalkingSocket.last = this
      TalkingSocket.made++
      // The real socket opens a tick later; a microtask is near enough, and
      // it lets `connect` attach its listeners first.
      queueMicrotask(() => this.fire('open', {}))
    }
    addEventListener(type: string, fn: (e: unknown) => void): void {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn])
    }
    send(data: string): void {
      this.sent.push(data)
    }
    close(): void {
      this.closed = true
    }
    fire(type: string, event: unknown): void {
      for (const fn of this.listeners.get(type) ?? []) fn(event)
    }
    /** What the Partieserver says back. */
    say(message: unknown): void {
      this.fire('message', { data: JSON.stringify(message) })
    }
  }

  const REFUSAL = 'Diese Partie nimmt keine Nachzügler auf.'

  const META = {
    seed: 'abgewiesen',
    totalRounds: 20,
    startingCapital: 500_000,
    joinPolicy: 'nur-zu-beginn' as const,
    sicht: 'normal' as const,
    travel: 'runde' as const,
    minutesPerPip: 6,
    durationHours: 24,
    packId: 'classic',
    createdAt: 0,
  }

  /** Ask for a seat and let the handshake run. */
  async function asking(): Promise<TalkingSocket> {
    ;(globalThis as { WebSocket: unknown }).WebSocket = TalkingSocket
    useGame.getState().join('WZUH', 'Tobias')
    await Promise.resolve()
    return TalkingSocket.last!
  }

  it('says why, instead of laying the line for ever', async () => {
    const socket = await asking()
    socket.say({ t: 'error', reason: REFUSAL })

    expect(useGame.getState().state).toBeNull()
    // The connecting screen now has something to draw besides a dash.
    expect(useGame.getState().notice).toBe(REFUSAL)
    expect(useGame.getState().net?.code).toBe('WZUH')
  })

  it('forgets a table it was never let into', async () => {
    // Otherwise every later start walks back into the same refusal, and the
    // app has locked itself out of its own title page.
    const socket = await asking()
    expect(rememberedTable()).toMatchObject({ code: 'WZUH' })

    socket.say({ t: 'error', reason: REFUSAL })
    expect(rememberedTable()).toBeNull()
    expect(useGame.getState().restore()).toBe(false)
  })

  it('keeps the table when the refusal is only of a move', async () => {
    // A rejected action is not a rejected seat. Only a refusal arriving
    // before there is any state means we never got in at all.
    const socket = await asking()
    socket.say({ t: 'welcome', playerId: 'p1-abc', token: 'tk', meta: META, actions: [] })
    expect(useGame.getState().state).not.toBeNull()

    socket.say({ t: 'error', reason: 'Dieser Zug ist nicht erlaubt.' })
    expect(useGame.getState().notice).toBe('Dieser Zug ist nicht erlaubt.')
    expect(rememberedTable()).toMatchObject({ code: 'WZUH' })
  })

  it('folds the log under the rules the table sat down to', async () => {
    // The client used to open the table from every term but `regeln`, so an
    // edition-2 table was replayed under edition 1's weather: ships in
    // harbours the server had them sailing past, and every trade there
    // refused as "auf See".
    const socket = await asking()
    socket.say({ t: 'welcome', playerId: null, token: '', meta: { ...META, regeln: 2 }, actions: [] })
    expect(useGame.getState().state?.config.regeln).toBe(2)
  })

  it('keeps an older table without an edition on the first one', async () => {
    const socket = await asking()
    socket.say({ t: 'welcome', playerId: null, token: '', meta: META, actions: [] })
    expect(useGame.getState().state?.config.regeln).toBe(1)
  })

  /** A table two houses in, with one telegram on the wire. */
  const OPENING = [
    ...openingActions(['Ada', 'Bo']),
    { type: 'telegramm' as const, text: 'Ahoi', by: 'p1' },
  ]
  const telegrams = () => useGame.getState().log.filter((l) => l.kind === 'telegramm').length

  it('applies a move the server sends twice only once', async () => {
    const socket = await asking()
    socket.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: OPENING })
    expect(telegrams()).toBe(1)

    // The tail of what we already hold, sent again — a second socket, or a
    // reconnect racing an append. Only what is new may be applied.
    socket.say({ t: 'append', actions: OPENING.slice(2), from: 2 })
    expect(telegrams()).toBe(1)

    socket.say({
      t: 'append',
      actions: [{ type: 'telegramm', text: 'Noch einmal', by: 'p2' }],
      from: OPENING.length,
    })
    expect(telegrams()).toBe(2)
  })

  it('keeps a telegram unread across a reload', async () => {
    // George wrote while the app was being reloaded for a new version; the
    // fresh fold used to open read, and his telegram never showed a figure.
    const unread = () => {
      const { log, newsSeen } = useGame.getState()
      return log.filter((l) => l.id > newsSeen && l.kind === 'telegramm').length
    }
    let socket = await asking()
    socket.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: OPENING })
    useGame.getState().markNewsRead()
    expect(unread()).toBe(0)

    const later = [...OPENING, { type: 'telegramm' as const, text: 'Kaufe Kaffee', by: 'p2' }]
    socket = await asking()
    socket.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: later })
    expect(unread()).toBe(1)
  })

  it('asks for the whole table again when moves went missing', async () => {
    const socket = await asking()
    socket.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: OPENING })
    socket.say({
      t: 'append',
      actions: [{ type: 'telegramm', text: 'Zu spät', by: 'p2' }],
      from: OPENING.length + 3,
    })
    expect(telegrams()).toBe(1)
    expect(socket.closed).toBe(true)
  })

  it('lays one new line when a dropped one says so twice', async () => {
    const socket = await asking()
    vi.useFakeTimers()
    try {
      const before = TalkingSocket.made
      // What a browser does when the line goes: `error`, then `close`.
      socket.fire('error', {})
      socket.fire('close', {})
      vi.advanceTimersByTime(10_000)
      expect(TalkingSocket.made - before).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('lays a new line when the old one has gone quiet without a word', async () => {
    // A phone back from the pocket: the socket still reads as open, but the
    // server's moves stopped reaching it, a ship's arrival among them.
    const socket = await asking()
    vi.useFakeTimers()
    try {
      const before = TalkingSocket.made
      window.dispatchEvent(new Event('online'))
      expect(socket.sent.some((s) => JSON.parse(s).t === 'ping')).toBe(true)
      vi.advanceTimersByTime(6_000)
      expect(TalkingSocket.made - before).toBe(1)
      expect(socket.closed).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('lays a new line at once on coming back after a while away', async () => {
    // The installed app left in the background: its timers froze with it,
    // and the old line may be dead without anything having noticed.
    const socket = await asking()
    vi.useFakeTimers()
    const seen = vi.spyOn(document, 'visibilityState', 'get')
    try {
      const before = TalkingSocket.made
      seen.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      vi.advanceTimersByTime(60_000)
      seen.mockReturnValue('visible')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(TalkingSocket.made - before).toBe(1)
      expect(socket.closed).toBe(true)
    } finally {
      seen.mockRestore()
      vi.useRealTimers()
    }
  })

  it('catches up on coming back, though the server speaks before it welcomes', async () => {
    // Back from the background, with moves missed while away. The server
    // brings its clock up to date on the hello and tells every line of it —
    // the new one included, before its welcome. Taken for a gap, that move
    // had the line laid again, whose hello did the same: round and round,
    // and the screen stood at the hour the phone was put away.
    const first = await asking()
    first.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: OPENING })
    const missed = [
      ...OPENING,
      { type: 'telegramm' as const, text: 'Während Sie fort waren', by: 'p2' },
      { type: 'telegramm' as const, text: 'Und noch eins', by: 'p2' },
    ]
    const seen = vi.spyOn(document, 'visibilityState', 'get')
    try {
      seen.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
      seen.mockReturnValue('visible')
      document.dispatchEvent(new Event('visibilitychange'))
    } finally {
      seen.mockRestore()
      vi.restoreAllMocks()
    }
    await Promise.resolve()
    const second = TalkingSocket.last!
    expect(second).not.toBe(first)

    second.say({ t: 'append', actions: missed.slice(-1), from: missed.length - 1 })
    second.say({ t: 'welcome', playerId: 'p1', token: 'tk', meta: META, actions: missed })
    expect(second.closed).toBe(false)
    expect(telegrams()).toBe(3)
  })

  it('only asks the line after a glance away', async () => {
    const socket = await asking()
    vi.useFakeTimers()
    const seen = vi.spyOn(document, 'visibilityState', 'get')
    try {
      const before = TalkingSocket.made
      seen.mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      vi.advanceTimersByTime(3_000)
      seen.mockReturnValue('visible')
      document.dispatchEvent(new Event('visibilitychange'))
      expect(socket.sent.some((s) => JSON.parse(s).t === 'ping')).toBe(true)
      expect(TalkingSocket.made - before).toBe(0)
    } finally {
      seen.mockRestore()
      vi.useRealTimers()
    }
  })

  it('keeps a line that answers', async () => {
    const socket = await asking()
    vi.useFakeTimers()
    try {
      const before = TalkingSocket.made
      window.dispatchEvent(new Event('online'))
      socket.say({ t: 'pong' })
      vi.advanceTimersByTime(6_000)
      expect(TalkingSocket.made - before).toBe(0)
      expect(socket.closed).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('lets the refused watch instead, with no seat', async () => {
    const socket = await asking()
    socket.say({ t: 'error', reason: REFUSAL })

    // Watching asks for no name, which is exactly what the server reads as
    // "no seat, but here is the log".
    useGame.getState().join('WZUH', '')
    await Promise.resolve()
    const hello = JSON.parse(TalkingSocket.last!.sent[0] ?? '{}') as { t: string; name?: string }
    expect(hello.t).toBe('hello')
    expect(hello.name).toBe('')
  })
})

describe('the Börsenblatt after a reload', () => {
  /**
   * The journal was only ever written by events arriving live, so anything
   * that rebuilt a game from its action log — resuming, joining, and now
   * walking back in at start-up — opened the Nachrichten sheet empty on a
   * game fifty rounds old.
   */
  /** Play a couple of rounds, so there is a history worth losing. */
  function playOn(seed: string): void {
    useGame.getState().begin(['Ada', 'Bo'], { totalRounds: 20, seed })
    for (let turn = 0; turn < 6; turn++) {
      for (let guard = 0; guard < 12; guard++) {
        const g = useGame.getState()
        const s = g.state!
        if (s.phase === 'over') return
        if (s.phase === 'roll') g.dispatch({ type: 'roll' })
        else if (s.phase === 'move') {
          const to = legalSteps(g.ctx, s.players[s.activeIndex]!)[0]
          if (!to) break
          g.dispatch({ type: 'step', to })
        } else if (s.phase === 'konjunktur') g.dispatch({ type: 'drawKonjunktur' })
        else {
          g.dispatch({ type: 'endTurn' })
          break
        }
      }
    }
  }

  it('rebuilds the whole history from the log, not just what happens next', () => {
    playOn('blatt')
    const before = useGame.getState().log
    // Dice, harbours, rounds — a real trail, not two lines.
    expect(before.length).toBeGreaterThan(8)

    // What a reload does.
    useGame.getState().leave()
    expect(useGame.getState().resume()).toBe(true)

    const after = useGame.getState().log
    expect(after.length).toBe(before.length)
    expect(after.map((l) => l.text)).toEqual(before.map((l) => l.text))
    // Newest first, and the credit from the Exportbank at the very bottom.
    expect(after.at(-1)!.text).toMatch(/Exportbank kreditiert/)
    expect(after.some((l) => /würfelt/.test(l.text))).toBe(true)
  })

  it('opens read, so the pill does not cry wolf on every launch', () => {
    playOn('gelesen')
    useGame.getState().leave()
    useGame.getState().resume()

    const { log, newsSeen } = useGame.getState()
    expect(log.length).toBeGreaterThan(8)
    expect(log.filter((l) => l.id > newsSeen)).toHaveLength(0)
  })
})

describe('the two ways out', () => {
  it('leaving keeps the seat, so the code alone brings you back', () => {
    useGame.getState().join('WZUH', 'Tobias')
    // Only the server hands out a token, so stand one in for it.
    localStorage.setItem('vkzk.token.WZUH', 'geheim')

    useGame.getState().leave()

    expect(useGame.getState().net).toBeNull()
    expect(useGame.getState().state).toBeNull()
    // Not walked back into automatically — but the seat is still ours.
    expect(rememberedTable()).toBeNull()
    expect(hasSeatAt('WZUH')).toBe(true)
  })

  it('leaving a game at one device keeps the save', () => {
    useGame.getState().begin(['Ada', 'Bo'], { totalRounds: 20, seed: 'verlassen' })
    useGame.getState().dispatch({ type: 'endTurn' })
    const active = useGame.getState().state!.activeIndex

    useGame.getState().leave()
    expect(useGame.getState().state).toBeNull()

    // "Angefangene Partie fortsetzen" must still find it, at the same point.
    expect(useGame.getState().resume()).toBe(true)
    expect(useGame.getState().state!.activeIndex).toBe(active)
  })

  it('giving up hands the seat back as well', () => {
    useGame.getState().join('WZUH', 'Tobias')
    localStorage.setItem('vkzk.token.WZUH', 'geheim')

    useGame.getState().abandon()

    expect(rememberedTable()).toBeNull()
    expect(hasSeatAt('WZUH')).toBe(false)
  })

  it('giving up a game at one device deletes the save', () => {
    useGame.getState().begin(['Ada'], { totalRounds: 20, seed: 'aufgeben' })
    useGame.getState().abandon()
    expect(useGame.getState().resume()).toBe(false)
  })

  it('does not sail back to an online table after a new local game', () => {
    useGame.getState().join('WZUH', 'Tobias')
    useGame.getState().begin(['Ada'], { totalRounds: 20, seed: 'neu' })
    expect(rememberedTable()).toBeNull()
  })
})

/**
 * Coming in by the door the notification opened.
 *
 * A push saying a ship has made port carries the table's code in the address,
 * exactly as a hosted invitation does — and the app could not tell the two
 * apart, so tapping the notice about your own ship put you in front of a form
 * asking you to introduce yourself to your own trading house. The seat token
 * is the difference: hold one, and there is nothing left to ask.
 */
describe('an address that names a table', () => {
  it('walks straight in when the seat there is already ours', () => {
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ code: 'WZUH', name: 'Tobias' }))
    localStorage.setItem('vkzk.token.WZUH', 'platz-1')

    expect(useGame.getState().restore('WZUH')).toBe(true)
    expect(useGame.getState().net?.code).toBe('WZUH')
  })

  it('still sends a stranger to the join screen', () => {
    // Somebody else's link. That we happen to sit at another table is no
    // reason to walk past the invitation into it.
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ code: 'WZUH', name: 'Tobias' }))
    localStorage.setItem('vkzk.token.WZUH', 'platz-1')

    expect(useGame.getState().restore('FREM')).toBe(false)
    expect(useGame.getState().net).toBeNull()
  })

  it('prefers the table it names over the one last sat at', () => {
    // A table left behind whose ship is still at sea can still knock, and the
    // tap says plainly which of the two the player means.
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ code: 'WZUH', name: 'Tobias' }))
    localStorage.setItem('vkzk.token.WZUH', 'platz-1')
    localStorage.setItem('vkzk.token.BQGC', 'platz-2')

    expect(useGame.getState().restore('BQGC')).toBe(true)
    expect(useGame.getState().net?.code).toBe('BQGC')
  })

  it('names no table at all, and the remembered one still wins', () => {
    localStorage.setItem('vkzk.tisch.v1', JSON.stringify({ code: 'WZUH', name: 'Tobias' }))

    expect(useGame.getState().restore(null)).toBe(true)
    expect(useGame.getState().net?.code).toBe('WZUH')
  })
})

describe('a game at one device', () => {
  it('sits down to the current rules, and keeps them across a reload', () => {
    useGame.getState().begin(['Ada', 'Bo'], { totalRounds: 20, seed: 'stand' })
    expect(useGame.getState().state?.config.regeln).toBe(REGELSTAND)

    useGame.getState().leave()
    expect(useGame.getState().resume()).toBe(true)
    expect(useGame.getState().state?.config.regeln).toBe(REGELSTAND)
  })

  it('resumes a save from before editions on the first one', () => {
    useGame.getState().begin(['Ada', 'Bo'], { totalRounds: 20, seed: 'alt' })
    useGame.getState().leave()
    const key = Object.keys(localStorage).find((k) => {
      try {
        return 'regeln' in JSON.parse(localStorage.getItem(k) ?? '{}')
      } catch {
        return false
      }
    })!
    const file = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>
    delete file.regeln
    localStorage.setItem(key, JSON.stringify(file))

    expect(useGame.getState().resume()).toBe(true)
    expect(useGame.getState().state?.config.regeln).toBe(1)
  })
})

describe('a freight order at one device', () => {
  it('names the house when the order is taken up, as every real-time move must', () => {
    // Caught on the first render: the store stamped the actor onto a fixed
    // list of moves, the order's were not on it, and "Annehmen" did nothing.
    useGame.getState().begin(['Ada', 'Bo'], {
      packId: 'welt',
      travel: 'echtzeit',
      minutesPerPip: 30,
      durationHours: 168,
      auftraege: true,
      seed: 'auftrag-lokal',
    })
    const truth = useGame.getState().truth!
    const ship = flagship(truth.players[0]!)
    const goodId = exportsAt(useGame.getState().ctx, truth, ship.nodeId)[0]!
    const offer: Frachtauftrag = {
      id: 'probe',
      goodId,
      from: ship.nodeId,
      to: 'yokohama',
      premium: 500_000,
      sailingMs: 3_600_000,
      deadline: truth.now + 7_200_000,
      status: 'angeboten',
    }
    const withOffer = {
      ...truth,
      players: truth.players.map((p, i) => (i === 0 ? { ...p, auftrag: offer } : p)),
    }
    useGame.setState({ truth: withOffer, state: withOffer })

    useGame.getState().dispatch({ type: 'acceptAuftrag' })
    expect(useGame.getState().notice).toBeNull()
    expect(useGame.getState().truth!.players[0]!.auftraege?.[0]?.status).toBe('angenommen')
  })
})
