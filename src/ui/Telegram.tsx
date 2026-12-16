import { useState } from 'react'
import { TELEGRAM_LIMIT } from '@engine/reducer'
import { useT } from '@app/locale'

/**
 * Ein Telegramm aufgeben.
 *
 * Das Blatt war bisher nur zu lesen. Sitzen aber drei Häuser an drei Geräten,
 * so fehlt irgendwo die Zeile „verkaufst du mir den Kaffee?" — und der einzige
 * Ort, den alle drei ohnehin aufschlagen, ist dieser hier. Die Meldung geht
 * als Eintrag in den Spielverlauf und steht damit auf jedem Gerät, überlebt
 * jedes Neuladen und sortiert sich unter die Nachrichten des Tages ein.
 *
 * Knapp gehalten wie ein Formular der Post: eine Zeile, ein Knopf. Der Zähler
 * erscheint erst, wenn das Blatt knapp wird — vorher wäre er nur Buchhaltung
 * über eine Sache, die niemand ausreizt.
 */
export function TelegramForm({ onSend }: { onSend: (text: string) => void }) {
  const { t } = useT()
  const [text, setText] = useState('')
  const left = TELEGRAM_LIMIT - text.length
  const ready = text.trim().length > 0

  return (
    <form
      data-tour="telegram"
      className="mb-3 rounded-[2px] border border-black/15 bg-black/[0.03] px-2.5 py-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        onSend(text)
        setText('')
      }}
    >
      <div className="flex items-baseline gap-2">
        <label
          htmlFor="telegramm"
          className="smallcaps text-ink-soft shrink-0 text-[10px] tracking-[0.2em]"
        >
          {t('telegram.label')}
        </label>
        {left <= 30 && <span className="tnum text-ink-faint ml-auto text-[10px]">{left}</span>}
      </div>
      <div className="mt-1 flex items-center gap-2">
        <input
          id="telegramm"
          className="teletype placeholder:text-ink-faint focus:border-ink min-w-0 flex-1 border-b border-black/20 bg-transparent py-1 text-[13px] outline-none"
          value={text}
          maxLength={TELEGRAM_LIMIT}
          autoComplete="off"
          placeholder="…"
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="submit"
          className="btn-sm shrink-0 rounded-[2px] px-3 py-1 text-[12px]"
          disabled={!ready}
        >
          {t('telegram.send')}
        </button>
      </div>
    </form>
  )
}
