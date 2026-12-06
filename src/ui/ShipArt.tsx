import type { ReactNode } from 'react'
import type { ShipStyle } from '@engine/state'

/** The plan's dark ink: hull outlines, masts and rigging, flag poles. */
const INK = '#2a2118'

/**
 * A ship as the plan draws it, in one of the styles a house may choose.
 *
 * Every style is drawn in the house colour alone, with the same dark outline
 * on the hull, so a house is told apart by its colour first and its ship
 * second. All share one frame — bow to the right, the deck at y 22 from x 2
 * to 32, the hull below it to y 30 — so the deck heap (`deckLoad`) sits on
 * any of them, passed in as `children` between the upperworks and the hull.
 */
export function ShipArt({
  style,
  color,
  children,
}: {
  style: ShipStyle
  color: string
  children?: ReactNode
}) {
  const outline = { fill: 'none', stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round' as const }
  switch (style) {
    case 'dampfer':
      // Ocean liner: a long raked hull, two tiers of decks, one great funnel.
      return (
        <>
          <path d="M3 21V6M32 21V8" stroke={INK} strokeWidth={0.8} />
          <path d="M5 21v-8h22l2 3v5z" fill={color} opacity={0.85} />
          <path d="M9 13V9h13v4z" fill={color} opacity={0.85} />
          <path d="M13 9.5l1.6-9h6.4l-1.6 9z" fill={color} />
          <path d="M14.3 3.2l.4-2.2h6.3l-.4 2.2z" fill="#fbf8ef" opacity={0.55} />
          {children}
          <path d="M0 21h35l-5 9H5z" fill={color} />
          <g fill="#fbf8ef" opacity={0.8}>
            <circle cx={9} cy={24.6} r={0.9} />
            <circle cx={14} cy={24.6} r={0.9} />
            <circle cx={19} cy={24.6} r={0.9} />
            <circle cx={24} cy={24.6} r={0.9} />
          </g>
          <path d="M0 21h35l-5 9H5z" {...outline} />
        </>
      )

    case 'schoner':
      // Schooner: two masts, gaff sails in the house colour, a bowsprit.
      return (
        <>
          <path d="M11 21V-7M23 21V-5M32 19l6-4" stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
          <path d="M11.5 -6L20 -2.5V18H11.5z" fill={color} fillOpacity={0.7} stroke={INK} strokeWidth={0.6} strokeLinejoin="round" />
          <path d="M23.5 -4L31 -0.5V18H23.5z" fill={color} fillOpacity={0.7} stroke={INK} strokeWidth={0.6} strokeLinejoin="round" />
          <path d="M31.6 1L37.6 15.5H31.6z" fill={color} fillOpacity={0.55} stroke={INK} strokeWidth={0.5} strokeLinejoin="round" />
          <path d="M23 -5L37.6 15.5" stroke={INK} strokeWidth={0.4} />
          {children}
          <path d="M1 20q16 3 33 -1l-5 11H6z" fill={color} />
          <path d="M1 20q16 3 33 -1l-5 11H6z" {...outline} />
        </>
      )

    case 'kuemo':
      // Coaster: the bridge aft, a derrick over the well deck, a raised bow.
      return (
        <>
          <path d="M4.5 9V3.5h3V9z" fill={color} />
          <path d="M3 21V8h9v13z" fill={color} opacity={0.85} />
          <path d="M4.5 11h6" stroke="#fbf8ef" strokeWidth={1.1} opacity={0.7} />
          <path d="M21 21V1M21 3l8 10" stroke={INK} strokeWidth={1} strokeLinecap="round" />
          <path d="M29 13v4" stroke={INK} strokeWidth={0.5} />
          {children}
          <path d="M2 22h25l2-3h5l-4 11H6z" fill={color} />
          <path d="M2 22h25l2-3h5l-4 11H6z" {...outline} />
        </>
      )

    default:
      // Cargo steamer: the ship the plan has always drawn.
      return (
        <>
          <path d="M8 21V8h14l7 7v6z" fill={color} opacity={0.85} />
          <rect x="12" y="0" width="2.5" height="9" fill={color} />
          <rect x="19" y="2" width="2.5" height="7" fill={color} />
          {children}
          <path d="M2 22h30l-5 8H7z" fill={color} />
          <path d="M2 22h30l-5 8H7z" {...outline} />
        </>
      )
  }
}
