import type { RouteLeg } from '../classic/legs'

/**
 * The Pacific crossings, for the plan that goes all the way round.
 *
 * The lines that actually ran in the fifties, and few of them: the Pacific is
 * wide and empty, and five lanes across it are enough to make the long way
 * west a choice rather than the only road. Waypoints keep them where the
 * ships went — round the Aleutians to Vancouver, by Honolulu to San Francisco,
 * by Fiji from Sydney, the old galleon track from Manila to Acapulco, and the
 * southern run from New Zealand to Chile.
 *
 * Longitudes past the date line are written as they read on a chart, west as
 * negative; the map builder takes each point on the near side of the last.
 */
export const LEGS_PAZIFIK: readonly RouteLeg[] = [
  {
    a: 'yokohama',
    b: 'vancouver',
    via: [
      [42.0, 150.0],
      [49.5, 170.0],
      [51.5, -170.0],
      [50.5, -145.0],
    ],
  },
  {
    a: 'yokohama',
    b: 'sanfrancisco',
    via: [
      [29.0, 160.0],
      [21.0, -158.5],
      [30.0, -138.0],
    ],
  },
  {
    a: 'sydney',
    b: 'sanfrancisco',
    via: [
      [-26.0, 165.0],
      [-18.5, 178.5],
      [-2.0, -168.0],
      [20.5, -157.0],
      [31.0, -136.0],
    ],
  },
  {
    a: 'manila',
    b: 'acapulco',
    via: [
      [19.5, 128.0],
      [33.0, 160.0],
      [36.0, -160.0],
      [26.0, -118.0],
    ],
  },
  {
    a: 'auckland',
    b: 'valparaiso',
    via: [
      [-40.0, -170.0],
      [-43.0, -130.0],
      [-38.0, -90.0],
    ],
  },
]
