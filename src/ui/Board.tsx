import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useT } from '@app/locale'
import { AnchorGlyph } from './Glyphs'
import type { GameState, PlayerState, VehicleInstance } from '@engine/state'
import type { EngineContext } from '@engine/context'
import type { Port } from '@engine/types'
import { isPort } from '@engine/mapbuild'
import { project } from '@engine/geo'
import { flagship, voyageProgress } from '@engine/state'
import land from '@content/geo/land.json'
import { PLAYER_COLORS } from '@app/store'
import { CATEGORY_INK } from './Cargo'
import { deckLoad, heapSeed, MAX_DECK_LOAD, shuffled } from './deckLoad'
import { lotForAuftrag, takenAuftraege } from '@engine/auftraege'

const BOARD_W = 1200

/**
 * How far up or down a vessel is drawn from the node she is standing on.
 *
 * The fan exists for one case: two ships lying in the same harbour, where
 * without it the second is hidden under the first. It used to be struck from
 * the whole table instead — the house's seat at it, plus the vessel's place
 * in its own fleet — so every ship was offset whether or not there was
 * anything to be offset from, and the offset grew with the number of houses.
 * At six the first house's ship was drawn ten points off her node, and ten
 * points on a plan zoomed to a coastline is sixty pixels: she sat on the land
 * beside the sea lane she was sailing along.
 *
 * So a ship under way is drawn on her line, full stop — there is nothing at
 * sea for her to be hiding under. A ship in harbour is fanned against the
 * vessels actually lying there and no others, which is also why a lone ship
 * in an empty harbour now sits in it rather than just north of it.
 */
export function shipNudge(
  fleet: readonly { readonly id: string; readonly nodeId: string; readonly sailing: boolean }[],
  vessel: { readonly id: string; readonly nodeId: string; readonly sailing: boolean },
  gap = 9,
): number {
  // Said twice on purpose: the filter below would drop her anyway, but a
  // reader asking what happens to a ship at sea should find the answer in
  // the first line rather than infer it from a findIndex returning -1.
  if (vessel.sailing) return 0
  const alongside = fleet.filter((v) => !v.sailing && v.nodeId === vessel.nodeId)
  if (alongside.length < 2) return 0
  const berth = alongside.findIndex((v) => v.id === vessel.id)
  if (berth < 0) return 0
  // Centred on the node: fanning outwards from the first house left a table
  // of ten with its last ship a long way from the harbour it was in.
  return (berth - (alongside.length - 1) / 2) * gap
}
const MIN_K = 0.8
const MAX_K = 8
/**
 * How far past the top and bottom edges the camera may be pushed, as a share
 * of the visible height. Enough to lift a polar harbour clear of the Kopfzeile
 * or out from under a peeking sheet; not so much that the plan can be flicked
 * off the screen entirely.
 */
const EDGE_ROOM = 0.3
/** Below this the sea pips crowd together; above it they read as steps. */
const PIP_ZOOM = 1.15
const LABEL_ZOOM = 1.9

interface LandFile {
  readonly features: readonly { readonly continent: string; readonly polygons: number[][][][] }[]
}

const CONTINENT_FILL: Record<string, string> = {
  europa: 'var(--color-eu)',
  afrika: 'var(--color-af)',
  nordamerika: 'var(--color-na)',
  suedamerika: 'var(--color-sa)',
  asien: 'var(--color-as)',
  ozeanien: 'var(--color-oc)',
}

interface Point {
  x: number
  y: number
}

export interface BoardProps {
  readonly ctx: EngineContext
  readonly state: GameState
  readonly legalTargets: readonly string[]
  readonly onPick: (nodeId: string) => void
  readonly focusNode?: string | null
  readonly highlightPorts?: readonly string[]
  readonly now?: number
  readonly onPickPort?: (portId: string) => void
  /**
   * Whose course is drawn in full and animated. Every other visible voyage is
   * still drawn, faintly, in the colour of the house sailing it.
   */
  readonly coursePlayerId?: string | null
  /**
   * Bumping this recentres the plan on `focusNode`. The turn changing is the
   * usual reason: you should never have to hunt for your own ship.
   */
  readonly focusNonce?: number
  /**
   * A single harbour the player has asked to look at, from the Wohin? list.
   * Drawn apart from the green hints, and worth going to find.
   */
  readonly markedPort?: string | null
  /** Bumping this glides the plan to `markedPort`. */
  readonly markNonce?: number
  /**
   * Where every house's Frachtauftrag is bound, sealed in wax on the plan in
   * that house's colour — a rival's long voyage is worth knowing about too.
   */
  readonly orders?: readonly { readonly portId: string; readonly ink: string }[]
  /** Edition 4: the harbours where the open board's notices hang, in white. */
  readonly openOrderPorts?: readonly string[]
  /** A tap on a ship at sea: whose she is. */
  readonly onPickShip?: (playerId: string) => void
}

/** The open board's colour: a white flag on the plan, a white rule in the news. */
export const OPEN_NOTICE_INK = '#fbf8ef'

export function Board({
  ctx,
  state,
  legalTargets,
  onPick,
  focusNode,
  highlightPorts = [],
  now = 0,
  onPickPort,
  coursePlayerId = null,
  focusNonce = 0,
  markedPort = null,
  markNonce = 0,
  orders = [],
  openOrderPorts = [],
  onPickShip,
}: BoardProps) {
  const { t } = useT()
  const map = ctx.pack.map
  const { bounds } = map
  const worldId = `welt${useId().replace(/:/g, '')}`

  const H = useMemo(
    () => (BOARD_W * (bounds.maxLat - bounds.minLat)) / (bounds.maxLon - bounds.minLon),
    [bounds],
  )

  const xy = useCallback(
    (lat: number, lon: number) => project({ lat, lon }, bounds, { width: BOARD_W, height: H }),
    [bounds, H],
  )

  const positions = useMemo(() => {
    const m = new Map<string, Point>()
    for (const n of map.nodes) m.set(n.id, xy(n.lat, n.lon))
    return m
  }, [map.nodes, xy])

  const at = useCallback(
    (id: string | null | undefined): Point | null => (id ? (positions.get(id) ?? null) : null),
    [positions],
  )

  /*
   * A plan that goes round the world is drawn three times side by side, and
   * the camera is free to run on sideways for ever: past the Pacific on the
   * right lies America again. Anything that joins two points — a lane, a
   * course, a ship between two marks — joins them the short way, which on
   * a Pacific crossing means running off one edge, and the copy beside it
   * carries the line on in from the other.
   */
  const wrap = map.wrap === true
  /** `x` moved by whole worlds to lie nearest `from`. */
  const near = useCallback(
    (from: number, x: number) => (wrap ? x - BOARD_W * Math.round((x - from) / BOARD_W) : x),
    [wrap],
  )
  /** The sideways gap between two points, the short way round. */
  const gapX = useCallback((a: number, b: number) => near(a, b) - a, [near])

  // --- static geometry, computed once -------------------------------------

  /** Every coast as points on the board, for finding open water. */
  const landRings = useMemo(() => {
    const out: Point[][] = []
    const file = land as unknown as LandFile
    for (const feature of file.features) {
      for (const poly of feature.polygons) {
        for (const ring of poly) {
          let last: number | null = null
          const pts: Point[] = []
          for (const [raw, lat] of ring) {
            if (raw === undefined || lat === undefined) continue
            const lon: number =
              wrap && last !== null ? last + ((((raw - last) % 360) + 540) % 360) - 180 : raw
            last = lon
            pts.push(xy(lat, lon))
          }
          out.push(pts)
        }
      }
    }
    return out
  }, [xy, wrap])

  const landPaths = useMemo(() => {
    const file = land as unknown as LandFile
    return file.features.map((feature) => {
      let d = ''
      for (const poly of feature.polygons) {
        for (const ring of poly) {
          let last: number | null = null
          ring.forEach((pair, i) => {
            const raw = pair[0]
            const lat = pair[1]
            if (raw === undefined || lat === undefined) return
            // Round the world, a coast that crosses the date line runs on
            // past the edge rather than jumping back across the whole plan.
            const lon = wrap && last !== null ? last + ((((raw - last) % 360) + 540) % 360) - 180 : raw
            last = lon
            const p = xy(lat, lon)
            d += `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
          })
          d += 'Z'
        }
      }
      return { continent: feature.continent, d }
    })
  }, [xy, wrap])

  const lanePath = useMemo(() => {
    let d = ''
    for (const lane of map.lanes) {
      const a = positions.get(lane.a)
      const b = positions.get(lane.b)
      if (!a || !b) continue
      d += `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${near(a.x, b.x).toFixed(1)} ${b.y.toFixed(1)}`
    }
    return d
  }, [map.lanes, positions, near])

  /*
   * The title and the compass, printed in open water as on the board of
   * 1950, where they sit off Chile with Kap Horn below them. Every plan has
   * its own edges, so the place is found rather than fixed: the clearest
   * patch of sea — no coast, no harbour, no lane through the lettering —
   * and of the clear ones, the one nearest the lower left, where the
   * original puts it.
   */
  const cartouche = useMemo(
    () =>
      openWater(
        landRings,
        // Every lane as a row of points, so one passing between two marks
        // still counts as passing through.
        map.lanes.flatMap((lane) => {
          const a = positions.get(lane.a)
          const b = positions.get(lane.b)
          if (!a || !b) return []
          const bx = near(a.x, b.x)
          return [0, 0.25, 0.5, 0.75, 1].map((t) => ({
            x: a.x + (bx - a.x) * t,
            y: a.y + (b.y - a.y) * t,
          }))
        }),
        BOARD_W,
        H,
      ),
    [landRings, map.lanes, positions, near, H],
  )

  const seaDots = useMemo(
    () =>
      map.nodes
        .filter((n) => !isPort(n))
        .map((n) => ({ id: n.id, p: positions.get(n.id) }))
        .filter((d): d is { id: string; p: Point } => d.p !== undefined),
    [map.nodes, positions],
  )

  const ports = useMemo(
    () =>
      map.nodes
        .filter(isPort)
        .map((port) => ({ port, p: positions.get(port.id) }))
        .filter((d): d is { port: Port; p: Point } => d.p !== undefined),
    [map.nodes, positions],
  )

  // --- the camera ----------------------------------------------------------
  //
  // The plan is shown through a viewBox computed from the container's own
  // shape, so it always *covers* the screen. A fixed viewBox would be letter-
  // boxed: on a tall telephone a 1200x816 board fits to the width and leaves
  // dead bands above and below.

  const hostRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const measure = () => setSize({ w: host.clientWidth || 1, h: host.clientHeight || 1 })
    measure()

    // ResizeObserver is not everywhere — older browsers and jsdom lack it —
    // and a plain resize listener is a perfectly good fallback.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      window.addEventListener('orientationchange', measure)
      return () => {
        window.removeEventListener('resize', measure)
        window.removeEventListener('orientationchange', measure)
      }
    }
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  /** Pixels per board unit at which the plan just fills the container. */
  const coverScale = Math.max(size.w / BOARD_W, size.h / H) || 1

  const [cam, setCam] = useState({ k: 1, cx: BOARD_W / 2, cy: H / 2 })
  const camRef = useRef(cam)
  camRef.current = cam
  const animation = useRef(0)

  const clampCam = useCallback(
    (next: { k: number; cx: number; cy: number }) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, next.k))
      const scale = coverScale * k
      const vw = size.w / scale
      const vh = size.h / scale

      /*
       * The plan is not the only thing on the screen. The Kopfzeile sits over
       * the top of it and a sheet or the action bar over the bottom, so a
       * camera clamped exactly to the board can only ever show Vancouver or
       * Kapstadt *underneath* that furniture — you can see the harbour but
       * never get a clean tap at it. Letting the window run past the edge by
       * a slice of its own height gives those rows somewhere to go.
       *
       * Vertical only: the top and bottom are where the chrome is, and
       * overscrolling sideways would just walk the plan off into blank paper
       * for no gain.
       */
      const padY = vh * EDGE_ROOM

      const cx = wrap
        ? ((next.cx % BOARD_W) + BOARD_W) % BOARD_W
        : vw >= BOARD_W
          ? BOARD_W / 2
          : Math.min(BOARD_W - vw / 2, Math.max(vw / 2, next.cx))
      const cy =
        vh >= H
          ? Math.min(H / 2 + padY, Math.max(H / 2 - padY, next.cy))
          : Math.min(H - vh / 2 + padY, Math.max(vh / 2 - padY, next.cy))
      return { k, cx, cy }
    },
    [coverScale, size.w, size.h, H, wrap],
  )

  const scale = coverScale * cam.k
  const viewW = (size.w || BOARD_W) / scale
  const viewH = (size.h || H) / scale
  const viewX = cam.cx - viewW / 2
  const viewY = cam.cy - viewH / 2

  /** Client pixels to board units. */
  const toBoard = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = svgRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0) return { x: camRef.current.cx, y: camRef.current.cy }
      const s = coverScale * camRef.current.k
      const w = rect.width / s
      const h = rect.height / s
      return {
        x: camRef.current.cx - w / 2 + (clientX - rect.left) / s,
        y: camRef.current.cy - h / 2 + (clientY - rect.top) / s,
      }
    },
    [coverScale],
  )

  const stopAnimation = () => {
    if (animation.current) cancelAnimationFrame(animation.current)
    animation.current = 0
  }

  /** Zoom while holding one board point still under the finger. */
  const zoomAt = useCallback(
    (factor: number, clientX: number, clientY: number) => {
      stopAnimation()
      const rect = svgRef.current?.getBoundingClientRect()
      const anchor = toBoard(clientX, clientY)
      setCam((c) => {
        const k = Math.min(MAX_K, Math.max(MIN_K, c.k * factor))
        if (!rect) return clampCam({ ...c, k })
        const s = coverScale * k
        const w = rect.width / s
        const h = rect.height / s
        return clampCam({
          k,
          cx: anchor.x - (clientX - rect.left) / s + w / 2,
          cy: anchor.y - (clientY - rect.top) / s + h / 2,
        })
      })
    },
    [clampCam, coverScale, toBoard],
  )

  /**
   * Glide the camera to a node.
   *
   * `lift` pushes the camera centre below the node so the node itself rides
   * higher on screen — which is what you want when the lower part of the
   * screen is about to be a sheet.
   */
  const centreOn = useCallback(
    (nodeId: string | null | undefined, zoom?: number, lift = 0) => {
      const p = at(nodeId)
      if (!p) return
      stopAnimation()
      const from = { ...camRef.current }
      const k = zoom ?? Math.max(camRef.current.k, 2.6)
      const to = clampCam({ k, cx: p.x, cy: p.y + (lift * (size.h || H)) / (coverScale * k) })
      // Folded into the middle copy by the clamp; unfolded again to the copy
      // nearest where the camera is, so the glide never crosses the world.
      to.cx = near(from.cx, to.cx)
      const started = performance.now()
      const step = (t: number) => {
        const e = Math.min(1, (t - started) / 480)
        const ease = 1 - (1 - e) ** 3
        setCam({
          k: from.k + (to.k - from.k) * ease,
          cx: from.cx + (to.cx - from.cx) * ease,
          cy: from.cy + (to.cy - from.cy) * ease,
        })
        if (e < 1) animation.current = requestAnimationFrame(step)
      }
      animation.current = requestAnimationFrame(step)
    },
    [at, clampCam, coverScale, size.h, H, near],
  )

  useEffect(() => stopAnimation, [])

  /** Live pointers on the surface. One pans, two pinch. */
  const pointers = useRef(new Map<number, Point>())
  const panFrom = useRef<{ client: Point; cx: number; cy: number } | null>(null)
  const pinchFrom = useRef<{ dist: number; k: number } | null>(null)
  const moved = useRef(false)

  // At the start of a turn, go and find the ship rather than making the
  // player hunt for it.
  useEffect(() => {
    if (!focusNode) return
    centreOn(focusNode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce, size.w, size.h])

  // Asked to look at a harbour: go there, and leave it above the sheet.
  useEffect(() => {
    if (!markNonce || !markedPort) return
    centreOn(markedPort, 2.2, 0.16)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markNonce])

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    stopAnimation()
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved.current = false

    if (pointers.current.size === 1) {
      panFrom.current = {
        client: { x: e.clientX, y: e.clientY },
        cx: camRef.current.cx,
        cy: camRef.current.cy,
      }
      pinchFrom.current = null
      return
    }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      if (a && b) {
        pinchFrom.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: camRef.current.k }
      }
      panFrom.current = null
    }
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      const start = pinchFrom.current
      if (!a || !b || !start) return
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1
      moved.current = true
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const wanted = Math.min(MAX_K, Math.max(MIN_K, start.k * (dist / start.dist)))
      zoomAt(wanted / camRef.current.k, mid.x, mid.y)
      return
    }

    const start = panFrom.current
    if (!start) return
    const dxPx = e.clientX - start.client.x
    const dyPx = e.clientY - start.client.y
    if (Math.abs(dxPx) > 6 || Math.abs(dyPx) > 6) moved.current = true
    const s = coverScale * camRef.current.k
    setCam((c) => clampCam({ ...c, cx: start.cx - dxPx / s, cy: start.cy - dyPx / s }))
  }

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasTap = !moved.current && pointers.current.size === 1
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchFrom.current = null
    if (pointers.current.size === 0) panFrom.current = null

    const rest = [...pointers.current.values()][0]
    if (rest) {
      panFrom.current = { client: rest, cx: camRef.current.cx, cy: camRef.current.cy }
    }

    if (wasTap) handleTap(e.clientX, e.clientY)
  }

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY)
  }

  /**
   * Taps are resolved here rather than on each dot.
   *
   * Per-element handlers cannot work while the surface holds a pointer
   * capture, and a fingertip is far wider than a three-pixel circle anyway.
   * Picking the nearest candidate within a thumb's reach is both more robust
   * and much easier to hit.
   */
  const handleTap = (clientX: number, clientY: number) => {
    const point = toBoard(clientX, clientY)
    const s = coverScale * camRef.current.k
    const reach = 26 / s // about a fingertip, whatever the zoom

    const candidates: { id: string; x: number; y: number; ship?: boolean }[] = []
    const d0 = (c: { x: number; y: number }) => Math.hypot(gapX(point.x, c.x), c.y - point.y)
    if (legalTargets.length > 0) {
      for (const id of legalTargets) {
        const p = positions.get(id)
        if (p) candidates.push({ id, ...p })
      }
    } else {
      if (onPickPort) for (const { port, p } of ports) candidates.push({ id: port.id, ...p })
      // Only ships at sea: one lying in harbour sits on the harbour's own
      // dot, and a tap there is for the harbour — whose sheet names the
      // ships alongside.
      if (onPickShip) {
        for (const s of ships) {
          if (s?.sailing) candidates.push({ id: s.player.id, x: s.pos.x, y: s.pos.y - 2.5, ship: true })
        }
      }
    }
    if (candidates.length === 0) return

    let best: { id: string; d: number; ship: boolean } | null = null
    for (const c of candidates) {
      // A ship is drawn over whatever harbour she is passing, so a tap on
      // her hull is for her: anywhere on the drawing she wins outright.
      const d = d0(c) - (c.ship && d0(c) < Math.max(14 / s, 9) ? 1000 : 0)
      if (!best || d < best.d) best = { id: c.id, d, ship: c.ship === true }
    }
    if (!best || best.d > reach) return

    if (legalTargets.length > 0) onPick(best.id)
    else if (best.ship) onPickShip?.(best.id)
    else onPickPort?.(best.id)
  }

  // --- derived, cheap ------------------------------------------------------

  const targetSet = useMemo(() => new Set(legalTargets), [legalTargets])
  /** Each harbour's orders, in the colours of the houses bound there. */
  const ordersAt = useMemo(() => {
    const by = new Map<string, string[]>()
    for (const o of orders) by.set(o.portId, [...(by.get(o.portId) ?? []), o.ink])
    return by
  }, [orders])
  const hintSet = useMemo(() => new Set(highlightPorts), [highlightPorts])
  const shutSet = useMemo(
    () => new Set(state.closures.map((c) => c.portId)),
    [state.closures],
  )
  const occupiedPorts = useMemo(
    () => new Set(state.players.map((p) => flagship(p).nodeId)),
    [state.players],
  )

  // Every vessel of every house, not just the flagships. Gathered first so
  // that a ship in harbour can be fanned against the ones actually beside
  // her — see `shipNudge`.
  const afloat = state.players.flatMap((p) =>
    p.fleet
      .filter((v) => !v.hidden)
      .map((v) => ({ id: v.id, nodeId: v.nodeId, sailing: v.voyage !== null })),
  )

  const ships = state.players
    .flatMap((p) => p.fleet.map((vehicle) => ({ p, vehicle })))
    .map(({ p, vehicle }) => {
      // A rival's ship you cannot see is simply not drawn.
      if (vehicle.hidden) return null
      const here = at(vehicle.nodeId)
      if (!here) return null
      const voyage = vehicle.voyage ?? null
      const next = voyage ? at(voyage.route[0]) : null

      let pos = here
      if (voyage && next) {
        const t = voyageProgress(voyage, now || voyage.legStartedAt)
        const ahead = near(here.x, next.x)
        pos = { x: here.x + (ahead - here.x) * t, y: here.y + (next.y - here.y) * t }
      }
      const behind = voyage && next ? here : at(vehicle.cameFrom)
      const from = behind ? { x: near(pos.x, behind.x), y: behind.y } : null
      return {
        player: p,
        vehicle,
        pos,
        from,
        sailing: Boolean(voyage),
        nudge: shipNudge(afloat, {
          id: vehicle.id,
          nodeId: vehicle.nodeId,
          sailing: voyage !== null,
        }),
      }
    })

  /** Centre of the surface in client pixels, for the zoom buttons. */
  const midX = () => {
    const r = svgRef.current?.getBoundingClientRect()
    return r ? r.left + r.width / 2 : 0
  }
  const midY = () => {
    const r = svgRef.current?.getBoundingClientRect()
    return r ? r.top + r.height / 2 : 0
  }

  /**
   * Every course currently being sailed, in the colour of the house sailing it.
   *
   * Read off the state rather than handed in, which is what lets a house with
   * two ships see both, and rivals' courses show up as well — under Sicht
   * realistisch the projection has already set `voyage` to null on anything
   * the viewer has no business seeing, so there is nothing here to leak.
   *
   * Every course marches: the dashes run along it towards the destination, so
   * a chart with three ships under way looks like three ships under way. What
   * separates one's own from the rest is weight rather than motion — thicker,
   * darker, a ring at the destination, and the ants a little quicker — so the
   * eye still finds it first without the others being frozen to the paper.
   */
  const courses = useMemo(() => {
    /** A polyline through named nodes, skipping any this plan does not know. */
    const trace = (ids: readonly string[]) => {
      let d = ''
      let last: Point | null = null
      for (const id of ids) {
        const at = positions.get(id)
        if (!at) continue
        const p: Point = last ? { x: near(last.x, at.x), y: at.y } : at
        d += `${last ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
        last = p
      }
      return { d: d.includes('L') ? d : '', end: last }
    }

    const out: {
      key: string
      /** The whole voyage, harbour of departure to destination. */
      whole: string
      /** The part already under the keel, drawn as a wake. */
      sailed: string
      ink: string
      own: boolean
      end: Point | null
    }[] = []

    for (const player of state.players) {
      const ink = PLAYER_COLORS[player.colorIndex % PLAYER_COLORS.length]!.ink
      for (const vehicle of player.fleet) {
        const voyage = vehicle.voyage
        if (vehicle.hidden || !voyage) continue
        // `plan` is absent on a voyage begun by an older build; the route from
        // here on is then all there is to draw.
        const full = voyage.plan?.length ? voyage.plan : [vehicle.nodeId, ...voyage.route]
        const { d: whole, end } = trace(full)
        if (!whole) continue
        // Everything up to and including where she is now.
        const passed = full.slice(0, Math.max(2, full.indexOf(vehicle.nodeId) + 1))
        out.push({
          key: vehicle.id,
          whole,
          sailed: full.indexOf(vehicle.nodeId) > 0 ? trace(passed).d : '',
          ink,
          own: player.id === coursePlayerId,
          end,
        })
      }
    }
    // The player's own course last, so it lies over the others.
    return out.sort((a, b) => Number(a.own) - Number(b.own))
  }, [state.players, positions, coursePlayerId, near])

  return (
    <div ref={hostRef} className="board-shell relative h-full w-full overflow-hidden">
      <svg
        ref={svgRef}
        viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        role="img"
        aria-label={t('board.chart')}
      >
        <defs>
          <radialGradient id="vignette" cx="50%" cy="45%" r="75%">
            <stop offset="60%" stopColor="#000000" stopOpacity="0" />
            <stop offset="100%" stopColor="#3a2d18" stopOpacity="0.35" />
          </radialGradient>
          <linearGradient id="seaSheen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#2a5f6b" stopOpacity="0.14" />
          </linearGradient>
        </defs>

        {/* The world beside the world, either side: the same drawing again,
            so the plan runs on however far it is dragged. Sea and land go
            down first for all three, and everything on the water after, so a
            lane or a ship running off one copy's edge is never painted over
            by the next copy's sea. */}
        {wrap && (
          <>
            <use href={`#${worldId}-grund`} x={-BOARD_W} />
            <use href={`#${worldId}-grund`} x={BOARD_W} />
          </>
        )}
        <g id={`${worldId}-grund`}>
          <SeaAndLand H={H} landPaths={landPaths} xy={xy} />
        </g>
        {wrap && (
          <>
            <use href={`#${worldId}`} x={-BOARD_W} />
            <use href={`#${worldId}`} x={BOARD_W} />
          </>
        )}
        <g id={worldId}>
          {/*
            One dotted stroke rather than six hundred little circles: the
            printed board's look at a fraction of the cost on a telephone.
          */}
          <path
            className="sea-lane"
            d={lanePath}
            strokeWidth={1.8}
            strokeDasharray="0.1 3.2"
            opacity={0.85}
          />

          {scale >= PIP_ZOOM && (
            <g fill="var(--color-route)">
              {seaDots.map((d) => (
                <circle
                  key={d.id}
                  cx={d.p.x}
                  cy={d.p.y}
                  // Keep a steady size on screen however far one is zoomed in.
                  r={Math.min(3.4, Math.max(1.8, 2.6 / scale))}
                  stroke="#ffffff"
                  strokeWidth={Math.min(0.9, 0.6 / scale)}
                  opacity={0.95}
                />
              ))}
            </g>
          )}

          {courses.map((c) => (
            <g key={`c-${c.key}`} pointerEvents="none">
              {/* Ein weicher Streifen darunter, damit die Linie über Land
                  und über See gleich gut lesbar bleibt. */}
              <path
                d={c.whole}
                fill="none"
                stroke={c.ink}
                strokeWidth={c.own ? 5 : 3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={c.own ? 0.2 : 0.12}
              />
              {/* Das Kielwasser: durchgezogen und blasser, damit auf einen
                  Blick zu sehen ist, wie weit die Fahrt gediehen ist. */}
              {c.sailed && (
                <path
                  d={c.sailed}
                  fill="none"
                  stroke={c.ink}
                  strokeWidth={c.own ? 2 : 1.3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={c.own ? 0.4 : 0.22}
                />
              )}
              <path
                d={c.whole}
                fill="none"
                stroke={c.ink}
                strokeWidth={c.own ? 2 : 1.3}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="6 5"
                opacity={c.own ? 0.95 : 0.45}
                style={{ animation: `course-ants ${c.own ? '1.1s' : '1.8s'} linear infinite` }}
              />
              {c.own && c.end && (
                <>
                  <circle cx={c.end.x} cy={c.end.y} r={7} fill={c.ink} opacity={0.15} />
                  <circle
                    cx={c.end.x}
                    cy={c.end.y}
                    r={5}
                    fill="none"
                    stroke={c.ink}
                    strokeWidth={1.6}
                    opacity={0.9}
                  />
                </>
              )}
            </g>
          ))}

          {[...targetSet].map((id) => {
            const p = positions.get(id)
            if (!p) return null
            return (
              <g key={`t-${id}`} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={12} fill="#ffffff" opacity={0.25} />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={5.5}
                  fill="none"
                  stroke="#1c6b4d"
                  strokeWidth={1.8}
                  style={{ animation: 'pulse-ring 1.6s ease-out infinite' }}
                />
              </g>
            )
          })}

          {ports.map(({ port, p }) => {
            const marked = port.id === markedPort
            const labelled =
              scale >= LABEL_ZOOM ||
              occupiedPorts.has(port.id) ||
              targetSet.has(port.id) ||
              hintSet.has(port.id) ||
              marked ||
              ordersAt.has(port.id) ||
              openOrderPorts.includes(port.id) ||
              port.id === focusNode
            return (
              <g key={port.id} className={onPickPort ? 'cursor-pointer' : undefined}>
                {/* The one the player asked about: gold, and breathing, so it
                    is findable on a plan with a hundred harbours on it. */}
                {marked && (
                  <>
                    <circle cx={p.x} cy={p.y} r={11} fill="#a9863f" opacity={0.22} />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={8}
                      fill="none"
                      stroke="#a9863f"
                      strokeWidth={2.2}
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={8}
                      fill="none"
                      stroke="#a9863f"
                      strokeWidth={1.4}
                      style={{ animation: 'pulse-ring 1.8s ease-out infinite' }}
                    />
                  </>
                )}
                {/* Frachtaufträge: a house flag on a mast over the harbour,
                    in the colour of each house bound there, one under the
                    other. The open board's order flies a white one — nobody's
                    yet, anybody's who gets there first. */}
                {(() => {
                  const flags = [
                    ...(openOrderPorts.includes(port.id)
                      ? [{ ink: OPEN_NOTICE_INK, open: true }]
                      : []),
                    ...(ordersAt.get(port.id) ?? []).map((ink) => ({ ink, open: false })),
                  ]
                  if (flags.length === 0) return null
                  const top = p.y - 8 - flags.length * 5.5
                  return (
                    <g>
                      <line
                        x1={p.x}
                        y1={p.y}
                        x2={p.x}
                        y2={top - 0.6}
                        stroke="#2a2118"
                        strokeWidth={0.8}
                        strokeLinecap="round"
                      />
                      {flags.map((f, i) => {
                        const y = top + i * 5.5
                        return (
                          <path
                            key={i}
                            aria-label={t(f.open ? 'auftrag.open.title' : 'auftrag.sheet.title')}
                            d={portFlag(p.x, y)}
                            fill={f.ink}
                            stroke="#2a2118"
                            strokeOpacity={f.open ? 0.45 : 0.25}
                            strokeWidth={0.5}
                            strokeLinejoin="round"
                          />
                        )
                      })}
                    </g>
                  )
                })()}
                {hintSet.has(port.id) && !marked && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={6}
                    fill="none"
                    stroke="#1c6b4d"
                    strokeWidth={1.2}
                    opacity={0.75}
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={2.6}
                  fill={shutSet.has(port.id) ? '#6b6b6b' : 'var(--color-rot)'}
                  stroke="#5a2018"
                  strokeWidth={0.5}
                />
                {/* Gesperrt: durchgestrichen wie im Kursbuch. Die Sperre steht
                    nur auf einer Handvoll Häfen und muß auf dem Plan sichtbar
                    sein, sonst erfährt man sie erst beim Anlegen. */}
                {shutSet.has(port.id) && (
                  <g stroke="#3b2a22" strokeWidth={1.1} strokeLinecap="round" opacity={0.9}>
                    <line x1={p.x - 4} y1={p.y - 4} x2={p.x + 4} y2={p.y + 4} />
                    <line x1={p.x - 4} y1={p.y + 4} x2={p.x + 4} y2={p.y - 4} />
                  </g>
                )}
                {labelled && (
                  <text className="port-label" x={p.x + 4} y={p.y + 2.6}>
                    {port.name}
                  </text>
                )}
              </g>
            )
          })}

          {ships.map((s) =>
            s ? (
              <Ship
                key={s.vehicle.id}
                player={s.player}
                x={s.pos.x}
                y={s.pos.y}
                heading={s.from ? Math.atan2(s.pos.y - s.from.y, s.pos.x - s.from.x) : 0}
                active={s.vehicle.id === flagship(s.player).id && s.vehicle.nodeId === focusNode}
                nudge={s.nudge}
                load={deckTokens(ctx, s.player, s.vehicle)}
                heap={heapSeed(s.vehicle.id, s.vehicle.cargo)}
                sailing={s.sailing}
                believed={s.vehicle.unseen === true}
              />
            ) : null,
          )}

          {cartouche && <Cartouche x={cartouche.x} y={cartouche.y} />}
        </g>

        <rect
          x={viewX}
          y={viewY}
          width={viewW}
          height={viewH}
          fill="url(#vignette)"
          pointerEvents="none"
        />
      </svg>

      {/*
       * Steuerung des Plans: eine Leiste wie oben, aus demselben Grund.
       *
       * Sie stand in der unteren rechten Ecke, wo ein aufgezogenes Blatt sie
       * verdeckt — auch der Blick, den »Hafen auf der Karte wählen« öffnet,
       * lässt das Blatt auf halber Höhe stehen. Auf halber Höhe am Rand steht
       * sie über allem, was von unten kommt, und unter der Kopfleiste.
       *
       * »Ganzer Plan« ist fort: zweimal Minus tut dasselbe, und der Knopf war
       * der einzige, der einen dorthin warf, wo das eigene Schiff nicht ist.
       */}
      <div className="paper pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 flex-col divide-y divide-black/15 overflow-hidden rounded-lg shadow-lg">
        <button
          className="pointer-events-auto px-2.5 py-1.5 text-lg leading-none transition-colors hover:bg-black/5"
          onClick={() => zoomAt(1.4, midX(), midY())}
          aria-label={t('board.zoomIn')}
        >
          +
        </button>
        <button
          className="pointer-events-auto px-2.5 py-1.5 text-lg leading-none transition-colors hover:bg-black/5"
          onClick={() => zoomAt(1 / 1.4, midX(), midY())}
          aria-label={t('board.zoomOut')}
        >
          −
        </button>
        <button
          className="pointer-events-auto flex items-center justify-center px-2.5 py-1.5 transition-colors hover:bg-black/5"
          onClick={() => centreOn(focusNode, 3)}
          aria-label={t('board.toMyShip')}
          title={t('board.toMyShip')}
        >
          <AnchorGlyph size={17} />
        </button>
      </div>
    </div>
  )
}

/**
 * Ocean, graticule and continents.
 *
 * None of it changes once the map is built, so it is held apart from the
 * ships: in real-time play the clock re-renders every second, and this is the
 * expensive half of the picture.
 */
const SeaAndLand = memo(function SeaAndLand({
  H,
  landPaths,
  xy,
}: {
  H: number
  landPaths: readonly { continent: string; d: string }[]
  xy: (lat: number, lon: number) => Point
}) {
  return (
    <>
      <rect width={BOARD_W} height={H} fill="var(--color-ocean)" />
      <rect width={BOARD_W} height={H} fill="url(#seaSheen)" />

      <g stroke="#6ba9b6" strokeWidth={0.4} opacity={0.3}>
        {Array.from({ length: 13 }, (_, i) => {
          const y = xy(-60 + i * 10, 0).y
          return <line key={`p${i}`} x1={0} y1={y} x2={BOARD_W} y2={y} />
        })}
        {Array.from({ length: 20 }, (_, i) => {
          const x = xy(0, -180 + i * 20).x
          return <line key={`m${i}`} x1={x} y1={0} x2={x} y2={H} />
        })}
      </g>

      <g stroke="var(--color-coast)" strokeWidth={0.7} strokeLinejoin="round">
        {landPaths.map((f) => (
          <path
            key={f.continent}
            d={f.d}
            fill={CONTINENT_FILL[f.continent] ?? '#d9cfa8'}
            fillRule="evenodd"
          />
        ))}
      </g>
    </>
  )
})

/**
 * The lots aboard as the deck heap wants them: each its trade, `!` if the
 * weather got to it, `^` if it is a lot a freight order is waiting for.
 * Stowed in an order shuffled from `heapSeed`, so the heap is restacked when
 * the load changes and not otherwise; the orders' lots go last, so they land
 * on top of the heap where their flags show.
 */
function deckTokens(ctx: EngineContext, player: PlayerState, vehicle: VehicleInstance): string {
  const flagged = new Set(
    vehicle.id === flagship(player).id
      ? takenAuftraege(player).flatMap((o) => lotForAuftrag(vehicle.cargo, o) ?? [])
      : [],
  )
  const rest = shuffled(
    vehicle.cargo.filter((c) => !flagged.has(c)),
    heapSeed(vehicle.id, vehicle.cargo),
  )
  const stowed = [...rest.slice(0, Math.max(0, MAX_DECK_LOAD - flagged.size)), ...flagged]
  return stowed
    .slice(-MAX_DECK_LOAD)
    .map(
      (c) =>
        `${ctx.goodsById.get(c.goodId)?.category ?? ''}${c.damaged ? '!' : ''}${flagged.has(c) ? '^' : ''}`,
    )
    .join(',')
}

/**
 * The house flag as the plan flies it over a port with an order bound there:
 * a swallowtail nine wide, four and a half deep, notched a third of the way
 * in. Shared with the crate that order is waiting for, and with its line in
 * the hold, so the three match.
 */
export function portFlag(x: number, y: number, width = 9): string {
  const k = width / 9
  return `M${x} ${y}h${9 * k}l${-2.6 * k} ${2.3 * k}l${2.6 * k} ${2.3 * k}h${-9 * k}z`
}

const Ship = memo(function Ship({
  player,
  x,
  y,
  heading,
  active,
  nudge,
  load,
  heap,
  sailing,
  believed = false,
}: {
  player: PlayerState
  x: number
  y: number
  heading: number
  active: boolean
  nudge: number
  /** What `deckTokens` makes of the hold: a string, so the memo holds. */
  load: string
  /** `heapSeed` of the hold: how this ship's heap is stacked just now. */
  heap: string
  sailing: boolean
  /** Sicht "realistisch": drawn where she was last reported, not where she is. */
  believed?: boolean
}) {
  const color = PLAYER_COLORS[player.colorIndex % PLAYER_COLORS.length]?.ink ?? '#1b1b1b'
  const deg = (heading * 180) / Math.PI
  const flip = Math.abs(deg) > 90 ? -1 : 1
  const lots = load ? load.split(',') : []
  const crates = useMemo(() => deckLoad(lots.length, heap), [lots.length, heap])
  return (
    <g
      transform={`translate(${x} ${y - 4 + nudge}) scale(${flip} 1)`}
      style={{
        transition: sailing ? 'none' : 'transform 260ms ease-out',
        opacity: believed ? 0.45 : 1,
      }}
    >
      {active && <circle cx={0} cy={3} r={11} fill="#fff8e0" opacity={0.55} />}
      {/* Das Kielwasser: an der Wasserlinie, und entlang des Kurses nach
          achtern. Es lag waagerecht auf Deckshöhe und hing, sobald der Kurs
          schräg lief, als heller Fleck quer neben dem Rumpf. Das Schiff wird
          nur gespiegelt, nie gedreht; das Kielwasser dreht sich mit dem Kurs,
          im gespiegelten Rahmen um den Spiegelwinkel. */}
      {sailing && (
        <path
          d="M-2 0 q-7 -1.8 -16 0.2 q9 1.6 16 -0.2 z"
          transform={`translate(0 8) rotate(${flip === 1 ? deg : 180 - deg})`}
          fill="#ffffff"
          opacity={0.55}
        />
      )}
      {believed && (
        <>
          {/* Last reported position: a pencilled guess, not a fix. */}
          <circle
            cx={0}
            cy={3}
            r={10}
            fill="none"
            stroke={color}
            strokeWidth={0.9}
            strokeDasharray="2 2"
            opacity={0.8}
          />
          <text x={9} y={-4} fontSize={9} fill={color} opacity={0.9}>
            ?
          </text>
        </>
      )}
      <g transform="translate(-8 -6) scale(0.5)">
        <path d="M2 22h30l-5 8H7z" fill={color} />
        {/* Funnels under a black cap, as the lines paint them, and an ink outline. */}
        <rect x="12" y="0" width="2.5" height="9" fill={color} stroke="#2a2118" strokeWidth={0.6} />
        <rect x="19" y="2" width="2.5" height="7" fill={color} stroke="#2a2118" strokeWidth={0.6} />
        <rect x="12" y="0" width="2.5" height="2" fill="#2a2118" />
        <rect x="19" y="2" width="2.5" height="2" fill="#2a2118" />
        <path d="M8 22V8h14l7 7v7z" style={{ fill: `color-mix(in srgb, ${color} 85%, #fbf8ef)` }} stroke="#2a2118" strokeWidth={0.7} strokeLinejoin="round" />
        {crates.map((heaped, i) => {
          const lot = lots[i] ?? ''
          const damaged = lot.includes('!')
          const ordered = lot.includes('^')
          // The order's crate is a size up, so its flag reads at a glance.
          const c = ordered
            ? {
                ...heaped,
                x: heaped.x - heaped.w * 0.2,
                y: heaped.y - heaped.h * 0.4,
                w: heaped.w * 1.4,
                h: heaped.h * 1.4,
              }
            : heaped
          const ink = CATEGORY_INK[lot.replace(/[!^]/g, '') as keyof typeof CATEGORY_INK]
          // A soaked crate has slumped further than its neighbours.
          const tilt = damaged ? c.tilt + (i % 2 ? 9 : -9) : c.tilt
          return (
            <g key={i} transform={`rotate(${tilt} ${c.x + c.w / 2} ${c.y + c.h / 2})`}>
              <rect
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                rx={0.4}
                fill={damaged ? '#8f7a58' : '#c8a877'}
                stroke="#4a3520"
                strokeWidth={0.8}
              />
              {/* The trade's colour, as the hold's crates carry it. */}
              {ink && !ordered && (
                <rect
                  x={c.x + 0.4}
                  y={c.y + 0.4}
                  width={1.3}
                  height={c.h - 0.8}
                  fill={ink}
                  opacity={damaged ? 0.5 : 1}
                />
              )}
              {ordered && (
                // The shipper's lot is stencilled with the very flag its
                // destination flies on the plan, so the two read as one.
                <>
                  <line
                    x1={c.x + 1.3}
                    y1={c.y + c.h * 0.86}
                    x2={c.x + 1.3}
                    y2={c.y + c.h * 0.14}
                    stroke="#2a2118"
                    strokeWidth={0.55}
                    strokeLinecap="round"
                  />
                  <path
                    d={portFlag(c.x + 1.3, c.y + c.h * 0.14, c.w - 2)}
                    fill={color}
                    stroke="#2a2118"
                    strokeWidth={0.3}
                    strokeLinejoin="round"
                  />
                </>
              )}
              {damaged && (
                <>
                  {/* Water line and a split board: worth half, and it shows. */}
                  <rect
                    x={c.x + 0.4}
                    y={c.y + c.h * 0.55}
                    width={c.w - 0.8}
                    height={c.h * 0.45 - 0.4}
                    fill="#4e6f78"
                    opacity={0.35}
                  />
                  <path
                    d={`M${c.x + c.w * 0.45} ${c.y}l${c.w * 0.12} ${c.h * 0.4}l${-c.w * 0.1} ${c.h * 0.25}`}
                    fill="none"
                    stroke="#2a2118"
                    strokeWidth={0.5}
                  />
                </>
              )}
            </g>
          )
        })}
        <path d="M2 22h30l-5 8H7z" fill="none" stroke="#2a2118" strokeWidth="1.4" />
      </g>
    </g>
  )
})

/** How much sea the title and compass take, in board units. */
export const CARTOUCHE_W = 236
export const CARTOUCHE_H = 62

/**
 * The top-left corner of the clearest stretch of sea a CARTOUCHE_W x
 * CARTOUCHE_H block will fit in.
 *
 * Clear means clear all round, not merely not on top of anything: each spot
 * is scored for what lies under the lettering and, more lightly, for what
 * lies in three widening rings of sea around it, so the title ends up with
 * water on every side rather than jammed against a coast or a lane. The
 * board's own edges count as obstacles too — they are where the app's bars
 * sit. Among equally open spots, the one nearest the lower left wins, where
 * the original prints it. Run once per plan.
 */
export function openWater(
  rings: readonly Point[][],
  marks: readonly Point[],
  W: number,
  H: number,
): Point | null {
  const boxes = rings.map((r) => {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const p of r) {
      x0 = Math.min(x0, p.x)
      y0 = Math.min(y0, p.y)
      x1 = Math.max(x1, p.x)
      y1 = Math.max(y1, p.y)
    }
    return { x0, y0, x1, y1 }
  })
  const onLand = (x: number, y: number) => {
    if (x < 0 || y < 0 || x > W || y > H) return true
    for (let i = 0; i < rings.length; i++) {
      const b = boxes[i]!
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
      const r = rings[i]!
      let inside = false
      for (let j = 0, k = r.length - 1; j < r.length; k = j++) {
        const a = r[j]!
        const c = r[k]!
        if (a.y > y !== c.y > y && x < ((c.x - a.x) * (y - a.y)) / (c.y - a.y) + a.x) inside = !inside
      }
      if (inside) return true
    }
    return false
  }

  /** What a block grown by `pad` all round covers: coast heavily, lanes less. */
  const covered = (x: number, y: number, pad: number) => {
    let hits = 0
    const w = CARTOUCHE_W + 2 * pad
    const h = CARTOUCHE_H + 2 * pad
    for (let i = 0; i <= 8; i++) {
      for (let j = 0; j <= 4; j++) {
        if (onLand(x - pad + (w * i) / 8, y - pad + (h * j) / 4)) hits += 10
      }
    }
    for (const m of marks) {
      if (m.x > x - pad && m.x < x - pad + w && m.y > y - pad && m.y < y - pad + h) hits += 3
    }
    return hits
  }

  let best: { x: number; y: number; score: number } | null = null
  for (let x = 0; x + CARTOUCHE_W <= W; x += 12) {
    for (let y = 0; y + CARTOUCHE_H <= H; y += 10) {
      const under = covered(x, y, 0)
      if (under > 0) continue
      const score =
        covered(x, y, 14) * 4 +
        covered(x, y, 32) * 2 +
        covered(x, y, 56) +
        // Lower left first: the nearer that corner, the smaller the tiebreak.
        (x + (H - y - CARTOUCHE_H)) / (W + H)
      if (!best || score < best.score) best = { x, y, score }
    }
  }
  return best ? { x: best.x, y: best.y } : null
}

/**
 * »Von Kontinent zu Kontinent«, set as the board sets it: the little words
 * small, Kontinent large and bold, the second line stepped in. The title is
 * the game's name and is not translated. The compass stands beside it.
 */
const Cartouche = memo(function Cartouche({ x, y }: { x: number; y: number }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      pointerEvents="none"
      fill="#1d3f47"
      style={{ fontFamily: 'var(--font-display)' }}
    >
      <text x={0} y={26}>
        <tspan fontSize={13} fontWeight={600}>
          Von{' '}
        </tspan>
        <tspan fontSize={26} fontWeight={800}>
          Kontinent
        </tspan>
      </text>
      <text x={20} y={54}>
        <tspan fontSize={13} fontWeight={600}>
          zu{' '}
        </tspan>
        <tspan fontSize={26} fontWeight={800}>
          Kontinent
        </tspan>
      </text>
      <CompassRose x={CARTOUCHE_W - 26} y={CARTOUCHE_H / 2} />
    </g>
  )
})

const CompassRose = memo(function CompassRose({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={0.7} pointerEvents="none">
      <circle r={22} fill="none" stroke="#2a5f6b" strokeWidth={0.8} />
      <circle r={15} fill="none" stroke="#2a5f6b" strokeWidth={0.4} />
      <path d="M0 -21 L4 0 L0 21 L-4 0 Z" fill="#2a5f6b" opacity={0.75} />
      <path d="M-21 0 L0 -3.5 L21 0 L0 3.5 Z" fill="#2a5f6b" opacity={0.4} />
      <text y={-25} textAnchor="middle" fontSize={8} fill="#1d4b55">
        N
      </text>
    </g>
  )
})
