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

/**
 * The *stop* a wire ends on: a code word, not part of the sentence, so it is
 * set small and pale, and it never goes onto a line of its own.
 */
export function Stop() {
  const { t } = useT()
  return (
    <span className="smallcaps text-[11px] font-normal whitespace-nowrap text-black/45">
      {t('guide.stop')}
    </span>
  )
}

export function GuidePortrait({ size = 48 }: { size?: number }) {
  const { t } = useT()
  return <Portrait traits={GUIDE_TRAITS} size={size} title={t('guide.name')} />
}

/**
 * One wire from the Kapitän: the form head, his line, and the *stop* a
 * telegram ends on. Set as the Makler speaks — the same pale-green slip, the
 * same green ink — rather than in the teletype face, which the game keeps
 * for figures and ledger lines: a whole sentence in it reads as a printout,
 * not as somebody talking.
 */
export function GuideWire({ text, className = '' }: { text: string; className?: string }) {
  const { t } = useT()
  return (
    <div className={`paper-slip rounded-sm px-3 py-2 ${className}`}>
      <p className="smallcaps text-[10px] tracking-[0.3em] text-black/50">
        {t('guide.wire')} · {t('guide.short')}
      </p>
      <p className="text-press mt-1 text-[15px] leading-snug font-semibold">
        <Emph text={text} strong="press-dark font-bold" />{'\u00a0'}<Stop />
      </p>
    </div>
  )
}
