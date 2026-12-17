// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '@app/App'
import { useGame } from '@app/store'
import { endTour, startTour, useHelp } from '@app/help'
import { flagship } from '@engine/state'
import { t } from '@i18n'
import { STEPS } from './Tour'

const de = (key: Parameters<typeof t>[1], vars?: Parameters<typeof t>[2]) => t('de', key, vars)

function reset(): void {
  cleanup()
  localStorage.clear()
  // Twice: the first may only end a practice and go back to what it left.
  useGame.getState().abandon()
  useGame.getState().abandon()
  useHelp.setState({ handbook: false, step: 0, folded: false, sheet: null })
}

beforeEach(reset)
afterEach(reset)

describe('the tutorial', () => {
  it('leaves the game in hand saved and untouched, and goes back to it', () => {
    act(() => useGame.getState().begin(['Ada', 'Bo'], { totalRounds: 20, seed: 'echt' }))
    const before = localStorage.getItem('vkzk.partie.v1')
    expect(before).not.toBeNull()

    act(() => startTour())
    const practice = useGame.getState()
    expect(practice.practice).toBe(true)
    expect(practice.practiceReturn).toBe('local')
    expect(practice.state!.players.map((p) => p.name)).toEqual([de('tour.name'), de('tour.rival')])
    expect(practice.state!.config.travel).toBe('echtzeit')

    act(() => useGame.getState().dispatch({ type: 'tick', at: Date.now() + 1000 }))
    expect(localStorage.getItem('vkzk.partie.v1')).toBe(before)

    act(() => endTour())
    const back = useGame.getState()
    expect(back.practice).toBe(false)
    expect(back.state!.players.map((p) => p.name)).toEqual(['Ada', 'Bo'])
  })

  it('goes back to the title page when it was started from there', () => {
    act(() => startTour())
    expect(useGame.getState().practiceReturn).toBe('title')
    act(() => endTour())
    expect(useGame.getState().state).toBeNull()
  })

  it('does not let “give up the game” give up the game behind the practice', () => {
    act(() => useGame.getState().begin(['Ada'], { totalRounds: 20, seed: 'echt' }))
    act(() => startTour())
    act(() => useGame.getState().abandon())
    expect(localStorage.getItem('vkzk.partie.v1')).not.toBeNull()
    expect(useGame.getState().state!.players[0]!.name).toBe('Ada')
  })

  it('has a shipper on the practice quay whenever the lesson needs one', () => {
    act(() => startTour())
    expect(useGame.getState().stageOffer()).toBe(true)
    const offer = useGame.getState().state!.players[0]!.auftrag
    expect(offer?.status).toBe('angeboten')
    // Near enough not to keep a learner waiting, with time to read besides.
    const now = useGame.getState().state!.now
    expect(offer!.sailingMs).toBeLessThanOrEqual(120_000)
    expect(offer!.deadline - now).toBeGreaterThanOrEqual(30 * 60_000)
    act(() => useGame.getState().dispatch({ type: 'acceptAuftrag' }))
    const me = useGame.getState().state!.players[0]!
    expect(me.auftraege).toHaveLength(1)
    expect(flagship(me).cargo.some((c) => c.auftrag === offer!.id)).toBe(true)
  })

  it('has the exchange speak when the season is opened, on the sheet and in the ±%', () => {
    act(() => startTour())
    const chance = useGame.getState().truth!.config.realtime.marketChancePercent
    act(() => {
      expect(useGame.getState().stageMarket()).toBe(true)
    })
    const game = useGame.getState()
    expect(game.state!.marketCardId).not.toBeNull()
    expect(game.state!.saleModifierPercent).toBeGreaterThan(0)
    expect(game.lastEvents.some((e) => e.type === 'marketTurned')).toBe(true)
    // The certainty was for this one quotation only.
    expect(game.truth!.config.realtime.marketChancePercent).toBe(chance)
  })

  it('sails the other house by itself, without a word to the learner', () => {
    vi.useFakeTimers()
    try {
      act(() => startTour())
      act(() => {
        vi.advanceTimersByTime(1500)
      })
      const game = useGame.getState()
      const rival = game.truth!.players[1]!
      expect(rival.name).toBe(de('tour.rival'))
      expect(flagship(rival).voyage).toBeTruthy()
      expect(game.notice).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('is never staged at a real table', () => {
    act(() => useGame.getState().begin(['Ada'], { travel: 'echtzeit', auftraege: true, seed: 'echt' }))
    expect(useGame.getState().stageOffer()).toBe(false)
    expect(useGame.getState().stageMarket()).toBe(false)
  })

  it('says it is a practice, how to leave it, and walks on when the thing is done', async () => {
    act(() => startTour())
    render(<App />)
    expect(screen.getByText(de('tour.badge'))).toBeTruthy()
    expect(screen.getByRole('button', { name: de('tour.end') })).toBeTruthy()
    expect(screen.getByText(de('tour.step', { n: 1, total: STEPS.length }))).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: de('tour.next') }))
    expect(useHelp.getState().step).toBe(1)

    // Step two asks for the harbour, and has no button to skip it.
    expect(screen.queryByRole('button', { name: de('tour.next') })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: de('game.harbour') }))
    await waitFor(() => expect(useHelp.getState().step).toBe(2))
  })

  it('goes ashore when a shipper is waiting on the quay of his own accord', async () => {
    act(() => startTour())
    // He comes before the ledgers, so there are none to see on going ashore.
    expect(useGame.getState().stageOffer()).toBe(true)
    const ashore = STEPS.findIndex((s) => s.text === 'tour.s.offer') - 1
    expect(STEPS[ashore]!.text).toBe('tour.s.ashore')
    act(() => useHelp.setState({ step: ashore - 1 }))
    // jsdom lays nothing out, and the Kapitän only sees what has a size.
    const size = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ x: 0, y: 0, top: 0, left: 0, right: 40, bottom: 20, width: 40, height: 20 } as DOMRect)
    document.elementFromPoint = () => null
    HTMLElement.prototype.scrollIntoView = () => {}
    onTestFinished(() => {
      size.mockRestore()
      delete (document as { elementFromPoint?: unknown }).elementFromPoint
      delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView
    })
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: de('game.harbour') }))
    await waitFor(() => expect(useHelp.getState().step).toBe(ashore))
    fireEvent.click(container.ownerDocument.querySelector('[data-tour="ashore"]')!)
    await waitFor(() => expect(useHelp.getState().step).toBe(ashore + 1))
  })

  it('starts and ends on a clear screen, not under the Einstellungen it came from', async () => {
    act(() => useGame.getState().begin(['Ada'], { travel: 'echtzeit', seed: 'echt' }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: de('strip.settings') }))
    await waitFor(() => expect(useHelp.getState().sheet).toBe('einstellungen'))

    fireEvent.click(screen.getByRole('button', { name: de('tour.start') }))
    expect(useGame.getState().practice).toBe(true)
    await waitFor(() => expect(useHelp.getState().sheet).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: de('strip.settings') }))
    await waitFor(() => expect(useHelp.getState().sheet).toBe('einstellungen'))
    act(() => endTour())
    expect(useGame.getState().practice).toBe(false)
    await waitFor(() => expect(useHelp.getState().sheet).toBeNull())
  })

  it('opens the handbook from the card', () => {
    act(() => startTour())
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: de('hb.open') }))
    expect(screen.getByRole('dialog', { name: de('hb.title') })).toBeTruthy()
    // At a table it describes that table.
    expect(screen.getByText(de('hb.table.editionValue', { n: useGame.getState().state!.config.regeln }))).toBeTruthy()
  })
})

describe('the Spielanleitung', () => {
  it('opens from the title page, and offers the tutorial', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: de('hb.open') }))
    const page = screen.getByRole('dialog', { name: de('hb.title') })
    expect(page.textContent).toContain(de('hb.dice.title'))
    expect(page.textContent).toContain(de('hb.realtime.title'))
    fireEvent.click(screen.getByRole('button', { name: de('tour.start') }))
    expect(useGame.getState().practice).toBe(true)
    expect(screen.queryByRole('dialog', { name: de('hb.title') })).toBeNull()
  })

  it('describes only the way of sailing a table is played at', () => {
    act(() => useGame.getState().begin(['Ada'], { totalRounds: 20, seed: 'w' }))
    render(<App />)
    act(() => useHelp.setState({ handbook: true }))
    const page = screen.getByRole('dialog', { name: de('hb.title') })
    expect(page.textContent).toContain(de('hb.dice.title'))
    expect(page.textContent).not.toContain(de('hb.realtime.title'))
    expect(page.textContent).not.toContain(de('hb.orders.title'))
  })
})

describe('a house page', () => {
  it('lists the house’s orders on one’s own page as on anyone else’s', async () => {
    act(() => startTour())
    expect(useGame.getState().stageOffer()).toBe(true)
    act(() => useGame.getState().dispatch({ type: 'acceptAuftrag' }))
    const me = useGame.getState().state!.players[0]!
    expect(me.auftraege).toHaveLength(1)

    const { container } = render(<App />)
    fireEvent.click(container.querySelector('[data-tour="house"]')!)
    await waitFor(() => expect(useHelp.getState().sheet).toBe('kontor'))
    // The list on the page goes under a heading of its own.
    const headings = [...container.ownerDocument.querySelectorAll('h3')].map((h) => h.textContent?.trim())
    expect(headings).toContain(de('auftrag.sheet.title'))
  })
})
