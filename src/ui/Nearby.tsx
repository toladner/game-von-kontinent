import { named } from '@i18n/locale'
import type { EngineContext } from '@engine/context'
import { voyageProgress, type GameState, type VehicleInstance } from '@engine/state'
import { PLAYER_COLORS } from '@app/store'
import { useT } from '@app/locale'

/**
 * What lies about a ship or a harbour on the plan.
 *
 * A ship passing a harbour is drawn over it, and a tap there is for the
 * ship; a harbour's dot hides the hulls going by. So each card names its
 * neighbours, a tap away: from a ship the harbours she is passing, from a
 * harbour the other harbours round about and the ships at sea near it.
 */

/** Far enough for the harbour she is passing, near enough not to list a coast. */
export const NEARBY_KM = 600
const MAX_PORTS = 3
const MAX_SHIPS = 4

interface LatLon {
  readonly lat: number
  readonly lon: number
}

function km(a: LatLon, b: LatLon): number {
  const r = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Where a vessel is now: on her mark, or as far along the leg as she has come. */
export function vesselAt(ctx: EngineContext, vehicle: VehicleInstance, now: number): LatLon | null {
  const here = ctx.graph.nodesById.get(vehicle.nodeId)
  if (!here) return null
  const voyage = vehicle.voyage
  const next = voyage ? ctx.graph.nodesById.get(voyage.route[0] ?? '') : undefined
  if (!voyage || !next) return here
  const t = voyageProgress(voyage, now)
  // The plan is round: the short way across the date line, not the long one.
  let dLon = next.lon - here.lon
  if (dLon > 180) dLon -= 360
  if (dLon < -180) dLon += 360
  return { lat: here.lat + (next.lat - here.lat) * t, lon: here.lon + dLon * t }
}

/** Harbours within reach of a point, nearest first. */
export function portsNear(
  ctx: EngineContext,
  at: LatLon,
  except: string | null = null,
): readonly string[] {
  return [...ctx.portsById.values()]
    .filter((p) => p.id !== except)
    .map((p) => ({ id: p.id, d: km(at, p) }))
    .filter((p) => p.d <= NEARBY_KM)
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_PORTS)
    .map((p) => p.id)
}

/**
 * The houses with a ship at sea near a point, nearest first. Ships lying in
 * a harbour are that harbour's to name; hidden ones are nobody's.
 */
export function shipsNear(
  ctx: EngineContext,
  state: GameState,
  at: LatLon,
  now: number,
  except: string | null = null,
): readonly string[] {
  const best = new Map<string, number>()
  for (const p of state.players) {
    if (p.id === except) continue
    for (const v of p.fleet) {
      if (v.hidden || !v.voyage) continue
      const pos = vesselAt(ctx, v, now)
      if (!pos) continue
      const d = km(at, pos)
      if (d <= NEARBY_KM && d < (best.get(p.id) ?? Infinity)) best.set(p.id, d)
    }
  }
  return [...best]
    .sort((a, b) => a[1] - b[1])
    .slice(0, MAX_SHIPS)
    .map(([id]) => id)
}

/** One compact row of chips; nothing at all when nothing is near. */
export function Nearby({
  ctx,
  state,
  ports,
  ships,
  onShowPort,
  onShowPlayer,
}: {
  ctx: EngineContext
  state: GameState
  ports: readonly string[]
  ships: readonly string[]
  onShowPort?: (portId: string) => void
  onShowPlayer?: (playerId: string) => void
}) {
  const { t, locale } = useT()
  const shown = [
    ...(onShowPort ? ports : []).map((id) => ({ kind: 'port' as const, id })),
    ...(onShowPlayer ? ships : []).map((id) => ({ kind: 'ship' as const, id })),
  ]
  if (shown.length === 0) return null
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5" data-testid="nearby">
      <span className="smallcaps text-ink-soft mr-0.5 text-[11px]">{t('nearby.title')}</span>
      {shown.map((c) => {
        if (c.kind === 'port') {
          const port = ctx.portsById.get(c.id)!
          return (
            <button
              key={`p${c.id}`}
              type="button"
              onClick={() => onShowPort!(c.id)}
              className="flex min-h-7 items-center gap-1 rounded-full border border-black/20 px-2 text-[12px]"
            >
              <span className="size-2 rounded-full border-[1.5px] border-current" aria-hidden />
              {named(port)[locale]}
            </button>
          )
        }
        const p = state.players.find((x) => x.id === c.id)!
        const ink = PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length]!.ink
        return (
          <button
            key={`s${c.id}`}
            type="button"
            onClick={() => onShowPlayer!(c.id)}
            className="flex min-h-7 items-center gap-1 rounded-full border border-black/20 px-2 text-[12px]"
          >
            <span className="size-2 rounded-full" style={{ background: ink }} aria-hidden />
            {p.name}
          </button>
        )
      })}
    </div>
  )
}
