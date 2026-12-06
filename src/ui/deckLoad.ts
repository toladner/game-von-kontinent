/**
 * How a ship's cargo is stacked on the plan: a deck load, not a grid.
 *
 * A steamer leaving port with a full hold carried the rest on deck, lashed in
 * a heap that grew towards the funnels — and a heap is what a player should
 * see, because a full ship is now a ship at risk. So the crates go five along
 * the deck, then four on top, then three, each a little larger or smaller
 * than the next, the upper ones a touch askew where the lashings give.
 *
 * The wobble is drawn from a seed rather than from Math.random, so the heap is
 * the same on every frame and every device. The seed is the ship and what is
 * aboard (see `heapSeed`): the heap holds still while nothing happens to the
 * cargo, and is restacked — once — whenever a lot is bought, sold, lost or
 * soaked, the way a deck load is when the hands put their backs into it.
 *
 * Coordinates are the ship drawing's own: the deck runs from x 2 to 32 at
 * y 22, and the pile grows upwards from it.
 */
export interface DeckCrate {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** Degrees, about the crate's own centre. */
  readonly tilt: number
}

/** Crates per tier, bottom up: twelve in all, the most the plan will draw. */
export const TIERS: readonly number[] = [5, 4, 3]
export const MAX_DECK_LOAD = TIERS.reduce((sum, n) => sum + n, 0)

const DECK_Y = 21.5
const DECK_MID = 16.5
const GAP = 0.4

/** A small deterministic stream, enough to jitter a few crates. */
function stream(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/**
 * What the heap is seeded from: the ship and every lot aboard as it stands.
 * Lots keep their uid from purchase to sale, so this changes exactly when the
 * load does, and never on a tick of the clock.
 */
export function heapSeed(
  vehicleId: string,
  cargo: readonly { readonly uid: string; readonly damaged?: boolean }[],
): string {
  return `${vehicleId}|${cargo.map((c) => (c.damaged ? `${c.uid}!` : c.uid)).join(',')}`
}

/** The same items in an order drawn from `seed`: shuffled, but steadily. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  const next = stream(`shuffle:${seed}`)
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export function deckLoad(count: number, seed: string): DeckCrate[] {
  const n = Math.max(0, Math.min(count, MAX_DECK_LOAD))
  const next = stream(seed)
  const crates: DeckCrate[] = []
  let base = DECK_Y
  let placed = 0

  for (let tier = 0; tier < TIERS.length && placed < n; tier++) {
    const inTier = Math.min(TIERS[tier]!, n - placed)
    // Sizes first, so the tier can be centred on what it actually measures.
    const sizes = Array.from({ length: inTier }, () => {
      const s = 4.6 + next() * 1.4
      return { w: s + next() * 0.6, h: s - 0.3 + next() * 0.6 }
    })
    const width = sizes.reduce((sum, s) => sum + s.w, 0) + GAP * (inTier - 1)
    // Each tier sits a little off the one below, the way a heap settles.
    let x = DECK_MID - width / 2 + (tier === 0 ? 0 : (next() - 0.5) * 2.4)
    let tallest = 0
    for (const s of sizes) {
      const tilt = tier === 0 ? (next() - 0.5) * 3 : (next() - 0.5) * 14
      crates.push({ x, y: base - s.h, w: s.w, h: s.h, tilt })
      x += s.w + GAP
      tallest = Math.max(tallest, s.h)
    }
    // The next tier rests a touch into this one: crates settle.
    base -= tallest - 0.5
    placed += inTier
  }
  return crates
}
