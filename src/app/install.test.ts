// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { installWay, promptInstall, watchInstall } from './install'

const as = (ua: string, touch = 0) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  // jsdom has no touch screen to report, so one is lent to it.
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true })
}

afterEach(() => vi.restoreAllMocks())

describe('putting the game on the device', () => {
  it('tells each device its own way', () => {
    as('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    expect(installWay()).toBe('ios')
    // iPadOS asks for desktop pages and calls itself a Mac with a touch screen.
    as('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15', 5)
    expect(installWay()).toBe('ios')
    as('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15')
    expect(installWay()).toBe('mac')
    as('Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0')
    expect(installWay()).toBe('android')
    // Firefox on a desktop cannot install a web app at all, and says so.
    as('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0')
    expect(installWay()).toBe('unsupported')
    // Chrome that has not made its offer this time: the menu still can.
    as('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/138.0.0.0 Safari/537.36')
    expect(installWay()).toBe('menu')
  })

  it('offers the browser’s own dialog once it has one, and only once', async () => {
    watchInstall()
    const prompt = vi.fn(async () => {})
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    })
    window.dispatchEvent(offer)
    expect(offer.defaultPrevented).toBe(true)
    expect(installWay()).toBe('prompt')
    await promptInstall()
    expect(prompt).toHaveBeenCalledOnce()
    expect(installWay()).not.toBe('prompt')
  })
})
