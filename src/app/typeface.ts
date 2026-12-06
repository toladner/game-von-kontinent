import { create } from 'zustand'

/**
 * Which face the app is set in: the grotesk of the printed board, or the
 * antiqua the app was first drawn in.
 *
 * Everything the box printed — the plan, the cards, the rules sheet — is set
 * in a mid-century grotesk, so that is the default. The antiqua stays for
 * whoever has grown used to it. Like the language it is a property of the
 * person and the device, not of the game, so it lives in its own store and
 * is applied to the page rather than read by components.
 */
export type Typeface = 'grotesk' | 'antiqua'

export const TYPEFACES: readonly Typeface[] = ['grotesk', 'antiqua']

const TYPEFACE_KEY = 'vkzk.schrift'

function stored(): Typeface {
  try {
    const saved = localStorage.getItem(TYPEFACE_KEY)
    if (saved === 'grotesk' || saved === 'antiqua') return saved
  } catch {
    // Private mode: the default, and nothing remembered.
  }
  return 'grotesk'
}

interface TypefaceStore {
  readonly typeface: Typeface
  setTypeface: (typeface: Typeface) => void
}

export const useTypefaceStore = create<TypefaceStore>((set) => ({
  typeface: stored(),
  setTypeface: (typeface) => {
    try {
      localStorage.setItem(TYPEFACE_KEY, typeface)
    } catch {
      // Applies to this session; it just won't be remembered.
    }
    applyTypeface(typeface)
    set({ typeface })
  },
}))

/** Set the face on the page; the stylesheet does the rest. */
export function applyTypeface(typeface: Typeface): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.schrift = typeface
}
