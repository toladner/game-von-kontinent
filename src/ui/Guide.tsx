import type { PortraitTraits } from '@engine/persona'
import { useT } from '@app/locale'
import { Emph } from './Emph'
import { Portrait } from './Portrait'

/**
 * Kapitän a. D. Hinnerk Pottkieker, who explains the game.
 *
 * Drawn by hand rather than rolled from a name: he is one man everywhere he
 * appears, and he should look the part — the cap he never took off, the beard
 * that went grey at sea, the pipe, and eyes screwed up from laughing at his
 * own jokes.
 */
export const GUIDE_TRAITS: PortraitTraits = {
  gender: 'm',
  face: 0,
  hair: 3,
  beard: 4,
  headwear: 2,
  collar: 7,
  accessory: 2,
  age: 2,
  ink: 0,
  brows: 2,
  eyes: 1,
  mouth: 1,
  grey: true,
}

export function GuidePortrait({ size = 48 }: { size?: number }) {
  const { t } = useT()
  return <Portrait traits={GUIDE_TRAITS} size={size} title={t('guide.name')} />
}

/**
 * One wire from the Kapitän: the form head, his line in the teletype face,
 * and the *stop* a telegram ends on. The same pale-green slip the Makler and
 * the Konjunktur cards are printed on, so his voice is the game's voice.
 */
export function GuideWire({ text, className = '' }: { text: string; className?: string }) {
  const { t } = useT()
  return (
    <div className={`paper-slip rounded-sm px-3 py-2 ${className}`}>
      <p className="smallcaps text-[10px] tracking-[0.3em] text-black/50">
        {t('guide.wire')} · {t('guide.short')}
      </p>
      <p className="teletype mt-1 text-[14px] leading-snug">
        <Emph text={text} strong="press-dark font-bold" /> {t('guide.stop')}
      </p>
    </div>
  )
}
