import { useT } from '@app/locale'
import { isApple, promptInstall, useInstallWay } from '@app/install'

/**
 * How to put the game on this device as an app, told the way this device
 * does it: a button where the browser offers one, the menu to look in where
 * it does not, a plain word where this browser cannot do it, and nothing
 * once it has been done.
 */
export function InstallCard() {
  const { t } = useT()
  const way = useInstallWay()
  if (way === 'installed' || way === 'none') return null

  return (
    <div className="paper-card mt-4 flex items-center gap-3 rounded-md px-3.5 py-3" data-tour="install">
      <span className="text-xl leading-none" aria-hidden>
        📲
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-tight font-semibold">{t('install.title')}</p>
        <p className="text-ink-faint mt-0.5 text-[12px] leading-snug">
          {t(isApple() ? 'install.whyIos' : 'install.why')}
        </p>
        {way !== 'prompt' && (
          <p className="text-ink-soft mt-1.5 text-[12px] leading-snug font-semibold">
            {t(
              way === 'ios'
                ? 'install.ios'
                : way === 'mac'
                  ? 'install.mac'
                  : way === 'android'
                    ? 'install.android'
                    : way === 'menu'
                      ? 'install.menu'
                      : 'install.unsupported',
            )}
          </p>
        )}
      </div>
      {way === 'prompt' && (
        <button className="btn btn-sm shrink-0" onClick={() => void promptInstall()}>
          {t('install.button')}
        </button>
      )}
    </div>
  )
}
