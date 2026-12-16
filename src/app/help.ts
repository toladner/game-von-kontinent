import { create } from 'zustand'
import { t } from '@i18n'
import { currentLocale } from './locale'
import { useGame } from './store'

/**
 * What the Spielanleitung and the tutorial need to know about the screen.
 *
 * Kept apart from the game store because none of it is the game: whether the
 * handbook is open, which step of the practice the Kapitän is on, and which
 * sheet the game screen has up — the one thing the steps need to see that the
 * game state cannot tell them, since sheets are the screen's own business.
 */
interface HelpStore {
  /** The handbook, open over whatever screen is showing. */
  readonly handbook: boolean
  /** Which step of the tutorial; only read while practising. */
  readonly step: number
  /** The Kapitän folded away to a tab, for a look at the plan unobstructed. */
  readonly folded: boolean
  /** The sheet the game screen has open, as it calls it. */
  readonly sheet: string | null
}

export const useHelp = create<HelpStore>(() => ({
  handbook: false,
  step: 0,
  folded: false,
  sheet: null,
}))

export function openHandbook(): void {
  useHelp.setState({ handbook: true })
}

export function closeHandbook(): void {
  useHelp.setState({ handbook: false })
}

/** Put the game in hand aside and go out on the practice table. */
export function startTour(): void {
  useHelp.setState({ handbook: false, step: 0, folded: false, sheet: null })
  const locale = currentLocale()
  useGame.getState().startPractice(t(locale, 'tour.name'), t(locale, 'tour.rival'))
}

export function endTour(): void {
  useHelp.setState({ handbook: false, step: 0, folded: false })
  useGame.getState().endPractice()
}
