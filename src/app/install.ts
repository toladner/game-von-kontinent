import { useSyncExternalStore } from 'react'

/**
 * Putting the game on the device as an app.
 *
 * Installed, it opens full screen from its own icon, comes back to the table
 * without a browser tab to find, and — on an iPhone, only then — may tell the
 * merchant a ship has made port. Every browser installs differently: Chrome
 * and Edge hand the page a prompt to raise itself, Safari wants the merchant
 * to go through the Share menu or the Dock, and some cannot install at all.
 * So the way is worked out per device, and where there is none, that is
 * said too — so nobody goes looking for a menu entry that is not there.
 */

export type InstallWay =
  /** Already running as an app. */
  | 'installed'
  /** The browser has a prompt ready; one button raises it. */
  | 'prompt'
  /** iPhone or iPad: Share, then Add to Home Screen. */
  | 'ios'
  /** Safari on a Mac: File, then Add to Dock. */
  | 'mac'
  /** Android without a prompt to hand: the browser's own menu. */
  | 'android'
  /**
   * Chrome or Edge on a desktop that has not made its offer — it makes it
   * once a page load, and not again after being turned down — so the menu.
   */
  | 'menu'
  /** A browser that cannot install a web app, Firefox on a desktop among them. */
  | 'unsupported'
  /** Not yet known: no browser to ask. */
  | 'none'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPrompt | null = null
let installedNow = false
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

/**
 * Listen for the browser's offer. Called once at start-up, before the first
 * frame: Chrome makes the offer early and only once per page load.
 */
export function watchInstall(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (event) => {
    // Kept for our own button rather than shown as the browser's banner.
    event.preventDefault()
    deferred = event as InstallPrompt
    changed()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installedNow = true
    changed()
  })
}

/** An iPhone, iPod or iPad — which may call itself a Mac with a touch screen. */
export function isApple(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  )
}

/** Opened from its own icon rather than in a browser tab. */
export function isInstalled(): boolean {
  if (typeof window === 'undefined') return false
  return (
    installedNow ||
    (navigator as { standalone?: boolean }).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  )
}

export function installWay(): InstallWay {
  if (typeof navigator === 'undefined') return 'none'
  if (isInstalled()) return 'installed'
  if (deferred) return 'prompt'
  if (isApple()) return 'ios'
  const ua = navigator.userAgent
  if (/Android/.test(ua)) return 'android'
  // Safari 17 adds web apps to the Dock; Chrome, Edge and Firefox on a Mac
  // all say "Safari" in their agent string too, so they are ruled out first.
  if (ua.includes('Macintosh') && ua.includes('Safari/') && !/Chrome|Chromium|Edg|Firefox/.test(ua)) {
    return 'mac'
  }
  if (/Chrome|Chromium|Edg/.test(ua)) return 'menu'
  return 'unsupported'
}

/** Raise the browser's own install dialog. */
export async function promptInstall(): Promise<void> {
  const offer = deferred
  if (!offer) return
  // An offer can be used once.
  deferred = null
  await offer.prompt()
  const { outcome } = await offer.userChoice
  if (outcome === 'accepted') installedNow = true
  changed()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The way to install on this device, kept current as the browser makes its offer. */
export function useInstallWay(): InstallWay {
  return useSyncExternalStore(subscribe, installWay, () => 'none')
}
