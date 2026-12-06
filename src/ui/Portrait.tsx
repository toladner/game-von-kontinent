import { memo, useId, type ReactNode } from "react";
import type { PortraitTraits } from "@engine/persona";

/**
 * A procedurally engraved bust in an oval cameo.
 *
 * Everything is drawn from the trait numbers, so a trader's face is derived
 * from their name alone - no assets, no downloads, and the same merchant
 * looks the same on every device.
 *
 * The features live in lookup tables indexed by those numbers. Adding a
 * hairstyle is one entry here and one number in the generator's taste list;
 * nothing else in the app has to know.
 */

const INKS = ["#3b2a17", "#2a3340", "#3a2230"] as const;
const PAPER = "#e8dcc0";

/** Head shapes. Everything worn on the head is scaled to match. */
const FACES = [
  { rx: 11, ry: 13.5 },
  { rx: 12.5, ry: 13.5 },
  { rx: 10, ry: 15 },
  { rx: 11.5, ry: 12.2 },
  { rx: 12, ry: 14.6 },
  { rx: 10.4, ry: 12.8 },
] as const;

type Draw = (ink: string) => ReactNode;

/**
 * Hair. Indices 0-5 and 10-12 are cut for men, 4, 6-9 and 13-16 for women;
 * the renderer draws whichever number it is handed and leaves the taste to
 * the generator.
 */
const HAIR: readonly Draw[] = [
  // 0 — kahl
  () => null,
  // 1 — kurz gescheitelt
  (ink) => (
    <path d="M21 24 Q32 10 43 24 Q40 17 32 16 Q24 17 21 24 Z" fill={ink} />
  ),
  // 2 — seitlich gekämmt
  (ink) => (
    <path
      d="M20 26 Q22 12 32 13 Q44 13 44 27 Q41 18 32 18 Q23 18 20 26 Z"
      fill={ink}
    />
  ),
  // 3 — mit Geheimratsecken
  (ink) => (
    <path
      d="M21 25 Q26 11 43 18 Q44 24 43 27 Q40 19 30 20 Q24 21 21 25 Z"
      fill={ink}
    />
  ),
  // 4 — kurz gelockt
  (ink) => (
    <g fill={ink}>
      <circle cx="24" cy="19" r="4" />
      <circle cx="29" cy="15.8" r="4.6" />
      <circle cx="35" cy="15.8" r="4.6" />
      <circle cx="40" cy="19" r="4" />
      <circle cx="21.6" cy="23" r="3.2" />
      <circle cx="42.4" cy="23" r="3.2" />
    </g>
  ),
  // 5 — Zopf im Nacken
  (ink) => (
    <g fill={ink}>
      <path d="M21 24 Q32 11 43 24 Q40 16 32 15.5 Q24 16 21 24 Z" />
      <path d="M42 24 Q46.5 27 45.5 33 Q45 37 43 39 Q45 33 43.5 29 Q42.8 26 41 25 Z" />
    </g>
  ),
  // 6 — lang und offen
  (ink) => (
    <path
      d="M19 30 Q18 13 32 12 Q46 13 45 30 Q45 40 43 47 Q41 34 41 26 Q38 18 32 18 Q26 18 23 26 Q23 34 21 47 Q19 40 19 30 Z"
      fill={ink}
    />
  ),
  // 7 — hochgesteckt
  (ink) => (
    <g fill={ink}>
      <path d="M20 26 Q20 13 32 13 Q44 13 44 26 Q41 18 32 18 Q23 18 20 26 Z" />
      <circle cx="32" cy="9.5" r="5" />
      <path
        d="M27 11 Q32 8 37 11"
        stroke={PAPER}
        strokeWidth="0.6"
        fill="none"
        opacity="0.5"
      />
    </g>
  ),
  // 8 — Zopf über der Schulter
  (ink) => (
    <g fill={ink}>
      <path d="M20 27 Q20 13 32 13 Q44 13 44 27 Q41 18 32 18 Q23 18 20 27 Z" />
      <path d="M42 25 Q47 32 46 41 Q45.4 47 43 50 Q45.6 41 44 34 Q43 28.6 40.6 25.6 Z" />
      <g stroke={PAPER} strokeWidth="0.55" opacity="0.55" fill="none">
        <path d="M42.4 31 L45.6 33" />
        <path d="M43.4 36 L46 38" />
        <path d="M43.6 41 L45.6 43" />
      </g>
    </g>
  ),
  // 9 — Bubikopf
  (ink) => (
    <path
      d="M20 30 Q19 13 32 13 Q45 13 44 30 Q44 34 43 37 Q42 26 40 22 Q37 18 32 18 Q27 18 24 22 Q22 26 21 37 Q20 34 20 30 Z"
      fill={ink}
    />
  ),
  // 10 — Tolle
  (ink) => (
    <path
      d="M21 25 Q19.5 12 30 9.6 Q41 8.6 43.4 18 Q44.2 22 43 26 Q41 16 31 16.4 Q24 17 21 25 Z"
      fill={ink}
    />
  ),
  // 11 — Bürstenschnitt
  (ink) => (
    <g>
      <path
        d="M21.4 23 Q21.6 15 32 14.4 Q42.4 15 42.6 23 Q32 19.4 21.4 23 Z"
        fill={ink}
      />
      <path
        d="M25 18.6v-2.2M28.5 17.6v-2.4M32 17.3v-2.5M35.5 17.6v-2.4M39 18.6v-2.2"
        stroke={PAPER}
        strokeWidth="0.45"
        opacity="0.5"
      />
    </g>
  ),
  // 12 — Mittelscheitel mit Welle
  (ink) => (
    <path
      d="M20.6 26 Q20 13.6 32 13.4 Q44 13.6 43.4 26 Q42 18 33 18.6 L32 16.2 L31 18.6 Q22 18 20.6 26 Z"
      fill={ink}
    />
  ),
  // 13 — Pudellocken
  (ink) => (
    <g fill={ink}>
      <circle cx="23" cy="21" r="4" />
      <circle cx="27" cy="16.4" r="4.4" />
      <circle cx="32" cy="14.8" r="4.6" />
      <circle cx="37" cy="16.4" r="4.4" />
      <circle cx="41" cy="21" r="4" />
      <circle cx="21" cy="26.5" r="3.4" />
      <circle cx="43" cy="26.5" r="3.4" />
      <circle cx="21.6" cy="31.5" r="2.8" />
      <circle cx="42.4" cy="31.5" r="2.8" />
    </g>
  ),
  // 14 — lang mit Haarband
  (ink) => (
    <g>
      <path
        d="M19 30 Q18 13 32 12 Q46 13 45 30 Q45 40 43 46 Q41 34 41 26 Q38 18 32 18 Q26 18 23 26 Q23 34 21 46 Q19 40 19 30 Z"
        fill={ink}
      />
      <path
        d="M20.4 21.6 Q32 13.4 43.6 21.6"
        stroke={PAPER}
        strokeWidth="1.6"
        fill="none"
        opacity="0.8"
      />
    </g>
  ),
  // 15 — schulterlang gewellt
  (ink) => (
    <path
      d="M19.6 29 Q19 13 32 12.6 Q45 13 44.4 29 Q44.6 35 45.4 39 Q43.6 38 42.8 40 Q41.6 38.4 41.6 36 Q41.6 28 40.6 22.6 Q37 18 32 18 Q27 18 23.4 22.6 Q22.4 28 22.4 36 Q22.4 38.4 21.2 40 Q20.4 38 18.6 39 Q19.4 35 19.6 29 Z"
      fill={ink}
    />
  ),
  // 16 — Bob mit Pony
  (ink) => (
    <path
      d="M20 31 Q19 13 32 13 Q45 13 44 31 Q44 35 42.6 37.6 Q42 28 41.4 22.4 Q37 23 34 21.4 Q31 23.4 27.4 22 Q24.6 23.4 22.6 22.4 Q22 28 21.4 37.6 Q20 35 20 31 Z"
      fill={ink}
    />
  ),
];

/** Where a day's growth shows, for the Stoppeln. */
const STUBBLE = [
  [25, 36],
  [27, 38.6],
  [29.6, 40.2],
  [32, 40.8],
  [34.4, 40.2],
  [37, 38.6],
  [39, 36],
  [26.4, 34.4],
  [37.6, 34.4],
  [28.6, 35],
  [35.4, 35],
  [30.8, 42.4],
  [33.2, 42.4],
] as const;

const BEARDS: readonly Draw[] = [
  () => null,
  // 1 — Schnurrbart
  (ink) => (
    <path d="M26 34.5 Q32 33 38 34.5 L37 36 Q32 34.6 27 36 Z" fill={ink} />
  ),
  // 2 — Vollbart
  (ink) => (
    <path
      d="M22 33 Q24 46 32 47 Q40 46 42 33 Q38 41 32 41 Q26 41 22 33 Z"
      fill={ink}
    />
  ),
  // 3 — Kinnbart
  (ink) => (
    <g fill={ink}>
      <path d="M25 34 Q32 32.4 39 34 L38 35.8 Q32 34 26 35.8 Z" />
      <path d="M28 40 Q32 44 36 40 Q32 42 28 40 Z" />
    </g>
  ),
  // 4 — langer Vollbart
  (ink) => (
    <path
      d="M23 30 Q23 45 32 46 Q41 45 41 30 L41 37 Q38 42 32 42 Q26 42 23 37 Z"
      fill={ink}
    />
  ),
  // 5 — Backenbart
  (ink) => (
    <g fill={ink}>
      <path d="M21.5 26 Q20.5 38 25.5 41.5 Q24 34 24.2 26.5 Z" />
      <path d="M42.5 26 Q43.5 38 38.5 41.5 Q40 34 39.8 26.5 Z" />
    </g>
  ),
  // 6 — Kaiserbart
  (ink) => (
    <path
      d="M25 35 Q28.4 33 32 34.6 Q35.6 33 39 35 Q41 33.6 42 31.4 Q41.6 35.6 38.6 36.2 Q35 35.4 32 36.2 Q29 35.4 25.4 36.2 Q22.4 35.6 22 31.4 Q23 33.6 25 35 Z"
      fill={ink}
    />
  ),
  // 7 — Stoppeln
  (ink) => (
    <g fill={ink} opacity="0.45">
      {STUBBLE.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.42" />
      ))}
    </g>
  ),
  // 8 — Spitzbart
  (ink) => (
    <g fill={ink}>
      <path d="M27.6 34.8 Q32 33.6 36.4 34.8 L35.6 35.8 Q32 34.8 28.4 35.8 Z" />
      <path d="M29.6 39.4 Q32 47 34.4 39.4 Q32 41 29.6 39.4 Z" />
    </g>
  ),
];

const HEADWEAR: readonly Draw[] = [
  () => null,
  // 1 — Zylinder
  (ink) => (
    <g fill={ink}>
      <path d="M18 19 H46 V21 H18 Z" />
      <path d="M22 19 V9 H42 V19 Z" />
    </g>
  ),
  // 2 — Kapitänsmütze
  (ink) => (
    <g fill={ink}>
      <path d="M19 20 Q32 16 45 20 L45 22 Q32 18.5 19 22 Z" />
      <path d="M22 20 Q23 12 32 12 Q41 12 42 20 Z" />
      <path d="M22 18 H42 V19.5 H22 Z" fill={PAPER} opacity="0.5" />
    </g>
  ),
  // 3 — flache Kappe
  (ink) => <path d="M20 21 Q32 8 44 21 Q32 17 20 21 Z" fill={ink} />,
  // 4 — Haube
  (ink) => (
    <g>
      <path
        d="M17.5 30 Q17 11.5 32 10.5 Q47 11.5 46.5 30 Q44 21 40 18 Q37 15.5 32 15.5 Q27 15.5 24 18 Q20 21 17.5 30 Z"
        fill={ink}
      />
      <path
        d="M20 24 Q32 19 44 24"
        stroke={PAPER}
        strokeWidth="0.7"
        fill="none"
        opacity="0.45"
      />
      <path
        d="M19 29 Q22 40 27 43"
        stroke={ink}
        strokeWidth="1.1"
        fill="none"
      />
    </g>
  ),
  // 5 — Kopftuch
  (ink) => (
    <g fill={ink}>
      <path d="M19 27 Q19 12 32 12 Q45 12 45 27 Q42 19.5 32 19.5 Q22 19.5 19 27 Z" />
      <path d="M43 24 Q48 24 49 28 Q46 27.5 44.5 29 Q44.5 26 43 24 Z" />
    </g>
  ),
  // 6 — Melone
  (ink) => (
    <g fill={ink}>
      <path d="M18.4 20.6 Q32 17.4 45.6 20.6 L45.6 22 Q32 19 18.4 22 Z" />
      <path d="M22.6 20 Q22 9.6 32 9.6 Q42 9.6 41.4 20 Z" />
      <path
        d="M22.8 18 Q32 16.4 41.2 18"
        stroke={PAPER}
        strokeWidth="0.8"
        fill="none"
        opacity="0.5"
      />
    </g>
  ),
  // 7 — Hut mit Krempe
  (ink) => (
    <g fill={ink}>
      <path d="M14.6 21.4 Q32 15.6 49.4 21.4 Q46 23.2 32 19.8 Q18 23.2 14.6 21.4 Z" />
      <path d="M22 19.6 Q21.6 10.6 27 10.2 Q32 12.2 37 10.2 Q42.4 10.6 42 19.6 Z" />
      <path
        d="M22.2 17.4 H41.8"
        stroke={PAPER}
        strokeWidth="1.1"
        opacity="0.5"
      />
    </g>
  ),
  // 8 — Schiebermütze
  (ink) => (
    <g fill={ink}>
      <path d="M19.4 22.4 Q18.6 12 33 11.6 Q44.4 12 46.2 19 L49.4 21.4 Q40 21.8 33 19.6 Q24 19.2 19.4 22.4 Z" />
      <path
        d="M24 15.6 Q33 13.6 42 16.4"
        stroke={PAPER}
        strokeWidth="0.5"
        fill="none"
        opacity="0.45"
      />
    </g>
  ),
  // 9 — Matrosenmütze
  (ink) => (
    <g>
      <path
        d="M21.4 20.4 Q21 11.6 32 11.6 Q43 11.6 42.6 20.4 Z"
        fill={PAPER}
        stroke={ink}
        strokeWidth="0.9"
      />
      <path d="M21.2 18.4 H42.8 V21.4 H21.2 Z" fill={ink} />
      <path
        d="M42 20 L46.6 25.4 M42 20.6 L45 26.6"
        stroke={ink}
        strokeWidth="0.9"
      />
    </g>
  ),
  // 10 — Pillbox-Hütchen
  (ink) => (
    <g fill={ink}>
      <path d="M24.4 13.6 L38.8 12 L39.6 17 L25.2 18.6 Z" />
      <path
        d="M25 18.6 Q22 22 22.4 26"
        stroke={ink}
        strokeWidth="0.4"
        fill="none"
        opacity="0.5"
      />
    </g>
  ),
  // 11 — breiter Damenhut mit Blume
  (ink) => (
    <g>
      <path
        d="M11.4 21.4 Q32 14.6 52.6 21.4 Q48 23 32 19.2 Q16 23 11.4 21.4 Z"
        fill={ink}
      />
      <path d="M23 19.6 Q23 10.6 32 10.6 Q41 10.6 41 19.6 Z" fill={ink} />
      <path
        d="M23.2 17.6 H40.8"
        stroke={PAPER}
        strokeWidth="1.2"
        opacity="0.6"
      />
      <circle
        cx="39"
        cy="16.4"
        r="2"
        fill={PAPER}
        stroke={ink}
        strokeWidth="0.6"
      />
    </g>
  ),
];

/** A string of pearls, hanging in a shallow arc. */
const PEARLS = [23.4, 25.6, 27.8, 30, 32, 34, 36.2, 38.4, 40.6].map(
  (x, i) => [x, 48.8 + Math.sin((i / 8) * Math.PI) * 4.4] as const,
);

const COLLARS: readonly Draw[] = [
  // 0 — schlicht
  (ink) => <path d="M8 64 Q32 40 56 64 Z" fill={ink} opacity="0.9" />,
  // 1 — Hemdkragen mit Binder
  (ink) => (
    <g>
      <path d="M6 64 Q32 42 58 64 Z" fill={ink} opacity="0.9" />
      <path d="M26 47 L32 58 L38 47" fill={PAPER} opacity="0.85" />
      <path d="M32 50 L29.5 64 L34.5 64 Z" fill={ink} />
    </g>
  ),
  // 2 — Halstuch
  (ink) => (
    <g>
      <path d="M8 64 Q32 44 56 64 Z" fill={ink} opacity="0.9" />
      <path
        d="M24 47 L32 57 L40 47 Q32 52 24 47 Z"
        fill={PAPER}
        opacity="0.85"
      />
    </g>
  ),
  // 3 — Spitzenkragen
  (ink) => (
    <g>
      <path d="M7 64 Q32 43 57 64 Z" fill={ink} opacity="0.9" />
      <path
        d="M22 48 Q27 58 32 58 Q37 58 42 48 Q38 53 32 53 Q26 53 22 48 Z"
        fill={PAPER}
        opacity="0.85"
      />
      <circle cx="32" cy="55.5" r="1.4" fill={ink} />
    </g>
  ),
  // 4 — Fliege
  (ink) => (
    <g>
      <path d="M6 64 Q32 42 58 64 Z" fill={ink} opacity="0.9" />
      <path d="M26 47 L32 53 L38 47" fill={PAPER} opacity="0.85" />
      <path
        d="M32 51.6 L26.4 48.6 L26.4 54.6 Z M32 51.6 L37.6 48.6 L37.6 54.6 Z"
        fill={ink}
      />
      <circle cx="32" cy="51.6" r="1.2" fill={ink} />
    </g>
  ),
  // 5 — Rollkragen
  (ink) => (
    <g>
      <path d="M8 64 Q32 44 56 64 Z" fill={ink} opacity="0.9" />
      <path d="M25.4 41.6 H38.6 V48.6 Q32 50.4 25.4 48.6 Z" fill={ink} />
      <path
        d="M27.6 42.4v5.6M30 42.4v6M32.4 42.4v6M34.8 42.4v6M37 42.4v5.6"
        stroke={PAPER}
        strokeWidth="0.4"
        opacity="0.4"
      />
    </g>
  ),
  // 6 — Matrosenkragen
  (ink) => (
    <g>
      <path d="M8 64 Q32 44 56 64 Z" fill={ink} opacity="0.9" />
      <path
        d="M20 50 L32 62 L44 50 L40.6 48 L32 56.6 L23.4 48 Z"
        fill={PAPER}
        opacity="0.85"
      />
      <path
        d="M21.6 50.6 L32 61 L42.4 50.6"
        stroke={ink}
        strokeWidth="0.6"
        fill="none"
      />
    </g>
  ),
  // 7 — Uniformrock
  (ink) => (
    <g>
      <path d="M6 64 Q32 42 58 64 Z" fill={ink} opacity="0.95" />
      <path d="M27 47 L32 52 L37 47" fill={PAPER} opacity="0.85" />
      <g fill={PAPER} opacity="0.75">
        <circle cx="29.4" cy="56" r="0.9" />
        <circle cx="34.6" cy="56" r="0.9" />
        <circle cx="29.4" cy="60.6" r="0.9" />
        <circle cx="34.6" cy="60.6" r="0.9" />
      </g>
      <path
        d="M12.6 55.4 L19.6 50.4 M51.4 55.4 L44.4 50.4"
        stroke={PAPER}
        strokeWidth="1.4"
        opacity="0.6"
      />
    </g>
  ),
  // 8 — Perlenkette
  (ink) => (
    <g>
      <path d="M8 64 Q32 44 56 64 Z" fill={ink} opacity="0.9" />
      {PEARLS.map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="1.05"
          fill={PAPER}
          stroke={ink}
          strokeWidth="0.3"
        />
      ))}
    </g>
  ),
];

const ACCESSORIES: readonly Draw[] = [
  () => null,
  // 1 — Monokel
  (ink) => (
    <g>
      <circle
        cx="36.5"
        cy="28"
        r="4"
        fill="none"
        stroke={ink}
        strokeWidth="0.9"
      />
      <path d="M40 28 L45 24" stroke={ink} strokeWidth="0.6" />
    </g>
  ),
  // 2 — Pfeife
  (ink) => (
    <g>
      <path d="M35 37.5 L45 40" stroke={ink} strokeWidth="1.3" />
      <ellipse cx="46.5" cy="40.5" rx="2.6" ry="2" fill={ink} />
      <path
        d="M46 37.5 Q48.6 34.6 47 32.4"
        stroke={ink}
        strokeWidth="0.6"
        fill="none"
        opacity="0.55"
      />
    </g>
  ),
  // 3 — Schal
  (ink) => (
    <path
      d="M24 46 Q32 50 40 46 L40 48 Q32 52 24 48 Z"
      fill={ink}
      opacity="0.8"
    />
  ),
  // 4 — Ohrgehänge
  (ink) => (
    <g fill={ink}>
      <circle cx="21.8" cy="31.5" r="1.5" />
      <circle cx="42.2" cy="31.5" r="1.5" />
    </g>
  ),
  // 5 — Brille
  (ink) => (
    <g fill="none" stroke={ink} strokeWidth="0.85">
      <circle cx="27.5" cy="28" r="3.6" />
      <circle cx="36.5" cy="28" r="3.6" />
      <path d="M31.1 28 H32.9" />
      <path d="M23.9 27.2 L20.6 26" />
      <path d="M40.1 27.2 L43.4 26" />
    </g>
  ),
  // 6 — Zigarre
  (ink) => (
    <g>
      <path
        d="M34.6 37.4 L43.4 38.4"
        stroke={ink}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M43.6 38.4 L44.6 38.5" stroke={PAPER} strokeWidth="1.5" />
      <path
        d="M45 36.6 Q46.6 34 45.2 31.6 Q44 29.6 45.4 27.4"
        stroke={ink}
        strokeWidth="0.5"
        fill="none"
        opacity="0.45"
      />
    </g>
  ),
  // 7 — Augenklappe
  (ink) => (
    <g>
      <path d="M21 23.4 L43 26.4" stroke={ink} strokeWidth="0.7" />
      <ellipse cx="27.5" cy="28.2" rx="3.2" ry="2.7" fill={ink} />
    </g>
  ),
  // 8 — Kneifer
  (ink) => (
    <g fill="none" stroke={ink} strokeWidth="0.7">
      <ellipse cx="27.6" cy="28.4" rx="2.8" ry="2.4" />
      <ellipse cx="36.4" cy="28.4" rx="2.8" ry="2.4" />
      <path d="M30.4 28 Q32 26.8 33.6 28" />
      <path d="M39.2 29 Q42 36 39.4 44" strokeWidth="0.4" opacity="0.6" />
    </g>
  ),
  // 9 — Blume im Haar
  (ink) => (
    <g>
      {PETALS.map(([x, y]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r="1.3"
          fill={PAPER}
          stroke={ink}
          strokeWidth="0.45"
        />
      ))}
      <circle cx="40.6" cy="19" r="0.9" fill={ink} />
    </g>
  ),
];

/** Five petals round a heart, worn above the ear. */
const PETALS = [0, 72, 144, 216, 288].map(
  (a) =>
    [
      40.6 + Math.cos((a * Math.PI) / 180) * 1.7,
      19 + Math.sin((a * Math.PI) / 180) * 1.7,
    ] as const,
);

/** Brows: arched, straight and heavy, raised, drawn together. */
const BROWS = [
  ["M25 25.5 Q27.5 24.4 30 25.5", "M34 25.5 Q36.5 24.4 39 25.5"],
  ["M24.8 25 L30.2 25.2", "M33.8 25.2 L39.2 25"],
  ["M25 24.4 Q27.5 22.6 30 24", "M34 24 Q36.5 22.6 39 24.4"],
  ["M25 24.4 L30 25.8", "M34 25.8 L39 24.4"],
] as const;

/** Mouths: the old line, a smile, a laugh, a set jaw. */
const MOUTHS: readonly ((ink: string, woman: boolean) => ReactNode)[] = [
  (ink, woman) =>
    woman ? (
      <path
        d="M29.4 36.8 Q32 38.8 34.6 36.8 Q32 37.8 29.4 36.8 Z"
        fill={ink}
        opacity="0.85"
      />
    ) : (
      <path
        d="M29 37 Q32 38.6 35 37"
        stroke={ink}
        strokeWidth="0.9"
        fill="none"
      />
    ),
  (ink) => (
    <path
      d="M28.4 36.2 Q32 39.8 35.6 36.2"
      stroke={ink}
      strokeWidth="0.9"
      fill="none"
      strokeLinecap="round"
    />
  ),
  (ink) => (
    <path
      d="M28.6 36 Q32 41 35.4 36 Z"
      fill={ink}
      stroke={ink}
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
  ),
  (ink) => (
    <path
      d="M29.2 37.4 H34.8"
      stroke={ink}
      strokeWidth="0.9"
      strokeLinecap="round"
    />
  ),
];

export interface PortraitProps {
  readonly traits: PortraitTraits;
  readonly size?: number;
  readonly className?: string;
  readonly title?: string;
}

/**
 * Ein Bildnis im Siegelring seines Hauses.
 *
 * Die Farbe allein ist ein Punkt und sagt nur, welcher von zehn; das Bildnis
 * allein sagt, wer, aber nicht, wessen Schiff das rote auf dem Plan ist. Erst
 * beides zusammen verbindet das Gesicht mit der Farbe, unter der es fährt —
 * darum steht es überall gleich: oben in der Kopfzeile, in der Rangliste und
 * am Ende in der Schlußabrechnung.
 */
export function PortraitRing({
  traits,
  ink,
  size,
}: {
  traits: PortraitTraits;
  /** Die Hausfarbe, als Ring um das Oval. */
  ink: string;
  size: number;
}) {
  return (
    <span
      className="shrink-0 rounded-full"
      style={{ boxShadow: `0 0 0 2px ${ink}` }}
    >
      <Portrait traits={traits} size={size} />
    </span>
  );
}

export const Portrait = memo(function Portrait({
  traits,
  size = 56,
  className,
  title,
}: PortraitProps) {
  const uid = useId().replace(/:/g, "");
  const ink = INKS[traits.ink] ?? INKS[0]!;
  const face = FACES[traits.face] ?? FACES[0];
  const woman = traits.gender === "w";

  // Everything worn on the head is drawn for the default skull, then scaled
  // to whichever one this trader has — so a hat never floats off a long face.
  const sx = face.rx / FACES[0].rx;
  const sy = face.ry / FACES[0].ry;

  const draw = (table: readonly Draw[], i: number) =>
    (table[i] ?? table[0]!)(ink);
  const brows = (traits.brows ?? 0) % BROWS.length;
  const grey = traits.grey === true;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className ?? ""}`}
      role={title ? "img" : "presentation"}
      aria-label={title}
    >
      <defs>
        <clipPath id={`c${uid}`}>
          <ellipse cx="32" cy="33" rx="25" ry="28" />
        </clipPath>
        <pattern
          id={`h${uid}`}
          width="3"
          height="3"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 3 L3 0" stroke={ink} strokeWidth="0.5" opacity="0.35" />
        </pattern>
      </defs>

      <ellipse
        cx="32"
        cy="33"
        rx="26"
        ry="29"
        fill={PAPER}
        stroke={ink}
        strokeWidth="1.2"
      />

      <g clipPath={`url(#c${uid})`}>
        <rect x="0" y="0" width="64" height="64" fill={PAPER} />
        <rect
          x="0"
          y="0"
          width="64"
          height="64"
          fill={`url(#h${uid})`}
          opacity="0.5"
        />

        {/* Schultern */}
        {draw(COLLARS, traits.collar)}

        <g transform={`translate(32 28) scale(${sx} ${sy}) translate(-32 -28)`}>
          {/* Kopf */}
          <ellipse
            cx="32"
            cy="28"
            rx={FACES[0].rx}
            ry={FACES[0].ry}
            fill={PAPER}
            stroke={ink}
            strokeWidth="1"
          />

          {/* Haar liegt unter Hut und Haube; ergraut, wo die Jahre es wollen. */}
          <g opacity={grey ? 0.42 : 1}>{draw(HAIR, traits.hair)}</g>

          {/* Augen und Brauen */}
          {traits.eyes === 1 ? (
            // Lachfältchen: die Augen zu schmalen Bögen gekniffen.
            <g stroke={ink} strokeWidth="0.9" fill="none" strokeLinecap="round">
              <path d="M26 28.4 Q27.5 27 29 28.4" />
              <path d="M35 28.4 Q36.5 27 38 28.4" />
            </g>
          ) : (
            <g fill={ink}>
              <circle cx="27.5" cy="28" r={traits.eyes === 2 ? 1.5 : 1.1} />
              <circle cx="36.5" cy="28" r={traits.eyes === 2 ? 1.5 : 1.1} />
              {traits.eyes === 2 && (
                <g fill={PAPER}>
                  <circle cx="28" cy="27.5" r="0.45" />
                  <circle cx="37" cy="27.5" r="0.45" />
                </g>
              )}
            </g>
          )}
          <g
            stroke={ink}
            strokeWidth={brows === 1 ? 1.3 : woman ? 0.6 : 0.9}
            fill="none"
            opacity={grey ? 0.6 : 1}
          >
            <path d={BROWS[brows][0]} />
            <path d={BROWS[brows][1]} />
          </g>

          {/* Nase und Mund */}
          <path
            d="M32 29 L31 33 L33 33.4"
            stroke={ink}
            strokeWidth="0.7"
            fill="none"
          />
          {MOUTHS[traits.mouth ?? 0]!(ink, woman)}

          {/* Jahre auf See */}
          {traits.age >= 1 && (
            <g stroke={ink} strokeWidth="0.45" fill="none" opacity="0.55">
              <path d="M28.4 34.6 Q27.4 36.4 27.8 38" />
              <path d="M35.6 34.6 Q36.6 36.4 36.2 38" />
            </g>
          )}
          {traits.age === 2 && (
            <g stroke={ink} strokeWidth="0.45" fill="none" opacity="0.5">
              <path d="M30.6 22.6 Q32 21.8 33.4 22.6" />
              <path d="M22.6 29.4 Q24 30.4 24.4 31.6" />
              <path d="M41.4 29.4 Q40 30.4 39.6 31.6" />
            </g>
          )}

          <g opacity={grey ? 0.42 : 1}>{draw(BEARDS, traits.beard)}</g>
          {draw(HEADWEAR, traits.headwear)}
          {draw(ACCESSORIES, traits.accessory)}
        </g>
      </g>

      <ellipse
        cx="32"
        cy="33"
        rx="25"
        ry="28"
        fill="none"
        stroke={ink}
        strokeWidth="0.6"
        opacity="0.6"
      />
    </svg>
  );
});
