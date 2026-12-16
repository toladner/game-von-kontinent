import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@app/App'
import { useGame } from '@app/store'
import { hasSeatAt } from '@app/net'
import { keepUpToDate } from '@app/updates'
import { watchInstall } from '@app/install'
import { applyTypeface, useTypefaceStore } from '@app/typeface'
import { hasChosenLocale, useLocaleStore } from '@app/locale'
import { startTour } from '@app/help'
import '@fontsource-variable/hanken-grotesk/wght.css'
import '@fontsource-variable/hanken-grotesk/wght-italic.css'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Kein Wurzelelement gefunden.')

// Registered here rather than by the PWA plugin's injected snippet, which
// registers once and never asks again — see the module for why that matters.
keepUpToDate()
watchInstall()
applyTypeface(useTypefaceStore.getState().typeface)

/*
 * Back to the table before the first frame is drawn.
 *
 * Deliberately here rather than in an effect inside App: an effect runs after
 * the first paint, so the player would see the title page flash past on the
 * way back into their own game. Reconnecting is a start-up step, not a render.
 *
 * An invitation in the address bar outranks it. Somebody who has just been
 * sent a link to a new table is asking for that table, not for the one they
 * were sitting at yesterday — and the join screen is where they say so.
 *
 * Unless the seat at that table is already ours. A notification saying a ship
 * has made port carries the same kind of address, and it was landing the
 * player on a form asking them to introduce themselves to their own house.
 * Where a seat is held there is nothing to ask, so we walk straight in and
 * take the invitation back out of the address bar, so that leaving the table
 * later does not put the player in front of that form after all.
 */
const invitation = location.hash.match(/partie=([A-Za-z0-9]{3,8})/)?.[1]?.toUpperCase() ?? null

/*
 * /tutorial goes straight out on the tutorial — a link to hand somebody who
 * has never played. In whichever language this device already reads, and in
 * the original's where it has never been asked. The table this device sits
 * at, if any, is left standing for the end of the practice to go back to.
 * The address is put back to the root, so a reload is the game and not a
 * second practice.
 */
if (/^\/tutorial\/?$/i.test(location.pathname)) {
  history.replaceState(null, '', '/' + location.search)
  if (!hasChosenLocale()) useLocaleStore.getState().setLocale('de')
  startTour()
} else {
  // Whatever goes wrong taking the last table up again, the title page is
  // better than nothing: a throw here came before the first frame, and left
  // a dark screen with no error page and no way on.
  try {
    useGame.getState().restore(invitation)
  } catch (error) {
    console.error('Von Kontinent zu Kontinent — letzte Partie nicht wieder aufgenommen', error)
  }
  if (invitation && hasSeatAt(invitation)) {
    history.replaceState(null, '', location.pathname + location.search)
  }
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// For the watch in index.html: the game is up, and no rescue is needed.
;(window as { vkzkUp?: boolean }).vkzkUp = true
