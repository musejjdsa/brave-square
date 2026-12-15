/**
 * Brave Square coordinate system and Manhattan grid constants.
 *
 * Local units are metres, 1 unit = 1 m. Origin is the centre of
 * 7th Ave & W 42nd St. +x is grid-east (perpendicular to the avenues),
 * +z is grid-south (so grid-north is -z), +y is up.
 *
 * Derivation (2026-12-15, scripts/fetch-building-data.ts re-derives nothing;
 * these constants were measured once from NYC Street Centerline (CSCL,
 * dataset inkn-q76z) segments inside lat 40.750–40.765 / lon -73.998–-73.975):
 *  - Principal-axis fits of avenue centrelines give an avenue direction of
 *    61.02° from true east, i.e. the Manhattan grid runs 28.98° east of
 *    true north. Cross streets fit -29.0° from east, perpendicular.
 *  - Avenue/street centreline positions below are medians of CSCL vertices
 *    projected into grid coordinates (residuals typically < 0.5 m), shifted
 *    so 7th Ave x = 0 and W 42nd St z = 0.
 *  - Broadway centreline points are the CSCL vertices at each cross-street
 *    crossing; a straight fit is x = 56.0 + 0.2428·z (13.7° from the
 *    avenues, residuals up to ~4 m because the real centreline jogs at the
 *    pedestrian plazas), so the polyline is kept instead of the fit.
 *  - Roadway widths are CSCL `streetwidth` medians (feet → metres).
 *    Right-of-way widths are the standard Manhattan values: avenues 100 ft
 *    (30.48 m), cross streets 60 ft (18.29 m), W 42nd St 100 ft.
 */

export interface Vec2 {
  x: number;
  z: number;
}

/** Reference lon/lat the projection is anchored to (near 7th & 42nd). */
export const PROJECTION = {
  anchorLon: -73.986,
  anchorLat: 40.757,
  /** WGS84 metres per degree at the anchor latitude. */
  metresPerDegreeLat: 111_049.18,
  metresPerDegreeLon: 84_443.5,
  /** Manhattan grid rotation: avenues run this many degrees east of true north. */
  gridAngleDeg: 28.98,
  /** Grid-coordinate offset of the anchor, chosen so 7th Ave x=0, 42nd St z=0. */
  offsetX: -18.65,
  offsetZ: 131.7,
} as const;

const theta = (PROJECTION.gridAngleDeg * Math.PI) / 180;
// Unit vectors in (east, north) space.
const gridEast = { e: Math.cos(theta), n: -Math.sin(theta) };
const gridNorth = { e: Math.sin(theta), n: Math.cos(theta) };

/** Project WGS84 lon/lat to local grid metres. */
export const lonLatToGrid = (lon: number, lat: number): Vec2 => {
  const east = (lon - PROJECTION.anchorLon) * PROJECTION.metresPerDegreeLon;
  const north = (lat - PROJECTION.anchorLat) * PROJECTION.metresPerDegreeLat;
  return {
    x: east * gridEast.e + north * gridEast.n - PROJECTION.offsetX,
    z: -(east * gridNorth.e + north * gridNorth.n) - PROJECTION.offsetZ,
  };
};

export interface Avenue {
  /** Short label, e.g. "7th". */
  label: string;
  name: string;
  /** Centreline x in grid metres. */
  x: number;
  /** Roadway (curb-to-curb) width, metres. */
  roadwayWidth: number;
  /** Right-of-way (building-line to building-line) width, metres. */
  rowWidth: number;
}

export const AVENUES: readonly Avenue[] = [
  { label: '9th', name: '9th Avenue', x: -548.7, roadwayWidth: 21.34, rowWidth: 30.48 },
  { label: '8th', name: '8th Avenue', x: -274.3, roadwayWidth: 21.34, rowWidth: 30.48 },
  { label: '7th', name: '7th Avenue', x: 0, roadwayWidth: 18.29, rowWidth: 30.48 },
  { label: '6th', name: '6th Avenue (Avenue of the Americas)', x: 273.9, roadwayWidth: 18.29, rowWidth: 30.48 },
  { label: '5th', name: '5th Avenue', x: 585.3, roadwayWidth: 16.46, rowWidth: 30.48 },
];

export interface CrossStreet {
  /** Street number, e.g. 42. */
  number: number;
  name: string;
  /** Centreline z in grid metres (south positive). */
  z: number;
  roadwayWidth: number;
  rowWidth: number;
}

const street = (number: number, z: number, roadwayWidth = 10.06, rowWidth = 18.29): CrossStreet => ({
  number,
  name: `W ${number}${number === 41 ? 'st' : number === 42 ? 'nd' : number === 43 ? 'rd' : 'th'} St`,
  z,
  roadwayWidth,
  rowWidth,
});

export const CROSS_STREETS: readonly CrossStreet[] = [
  street(40, 163.4),
  street(41, 84.5),
  street(42, 0, 18.29, 30.48),
  street(43, -85.5),
  street(44, -164.9),
  street(45, -244.6),
  street(46, -324.5),
  street(47, -403.4),
  street(48, -482.9),
  street(49, -562.2),
];

/** Broadway centreline polyline (CSCL vertices at cross-street crossings). */
export const BROADWAY_CENTRELINE: readonly Vec2[] = [
  { x: 98.5, z: 163.4 }, // W 40th
  { x: 76.7, z: 84.5 }, // W 41st
  { x: 52.3, z: 0 }, // W 42nd
  { x: 33.9, z: -85.5 }, // W 43rd
  { x: 17.5, z: -164.9 }, // W 44th
  { x: -0.1, z: -244.6 }, // W 45th (crosses 7th Ave here)
  { x: -24.2, z: -324.5 }, // W 46th
  { x: -45.1, z: -403.4 }, // W 47th
  { x: -63.6, z: -482.9 }, // W 48th
  { x: -76.1, z: -562.2 }, // W 49th
];

export const BROADWAY = {
  name: 'Broadway',
  roadwayWidth: 18.29,
  rowWidth: 24.38,
  /** Overall angle between Broadway and the avenues, degrees. */
  angleFromAvenuesDeg: 13.7,
} as const;

/** Interpolated Broadway centreline x at a given z. */
export const broadwayXAtZ = (z: number): number => {
  const pts = BROADWAY_CENTRELINE;
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  if (z >= first.z) {
    const next = pts[1]!;
    return first.x + ((z - first.z) * (next.x - first.x)) / (next.z - first.z);
  }
  if (z <= last.z) {
    const prev = pts[pts.length - 2]!;
    return last.x + ((z - last.z) * (prev.x - last.x)) / (prev.z - last.z);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (z <= a.z && z >= b.z) return a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z);
  }
  return 0;
};

const avenueX = (label: string): number => AVENUES.find((a) => a.label === label)!.x;
const streetZ = (number: number): number => CROSS_STREETS.find((s) => s.number === number)!.z;

/**
 * The closed core grid: 8th Ave (west) to 6th Ave (east), 48th St (north)
 * to 41st St (south). Bounds are avenue/street centrelines; the player is
 * kept inside the outer building lines by collision + gap-filler facades.
 */
export const CORE_BOUNDS = {
  west: avenueX('8th'),
  east: avenueX('6th'),
  north: streetZ(48),
  south: streetZ(41),
} as const;

/** Accurate outside ring: one block beyond the core on every side. */
export const RING_BOUNDS = {
  west: avenueX('9th'),
  east: avenueX('5th'),
  north: streetZ(49),
  south: streetZ(40),
} as const;

/**
 * Roadway extent of the closed grid. There are no roads beyond it:
 * avenues run only between the far curbs of W 41st/W 48th St, cross
 * streets only between the far curbs of 8th/6th Ave, so every edge
 * intersection is T-shaped (L-shaped at the corners).
 */
export const CORE_ROAD_EXTENT = {
  northZ: streetZ(48) - CROSS_STREETS.find((s) => s.number === 48)!.roadwayWidth / 2,
  southZ: streetZ(41) + CROSS_STREETS.find((s) => s.number === 41)!.roadwayWidth / 2,
  westX: avenueX('8th') - AVENUES.find((a) => a.label === '8th')!.roadwayWidth / 2,
  eastX: avenueX('6th') + AVENUES.find((a) => a.label === '6th')!.roadwayWidth / 2,
} as const;

/** Sidewalk/plaza height above the roadway datum (~6-inch NYC curb). */
export const CURB_HEIGHT = 0.15;

/**
 * Ground surface height at (x, z) ignoring buildings: CURB_HEIGHT on
 * sidewalks, plazas, block interiors and everywhere outside the closed
 * grid; 0 on roadways inside it. Purely location-based arithmetic
 * (avenue/street/Broadway band tests) — O(1), no collision queries —
 * which is what makes true curb stepping cheap: the player simply
 * follows this height while grounded.
 */
export const pedestrianSurfaceHeight = (x: number, z: number): number => {
  const { northZ, southZ, westX, eastX } = CORE_ROAD_EXTENT;
  if (x < westX || x > eastX || z < northZ || z > southZ) {
    return CURB_HEIGHT;
  }
  for (const avenue of AVENUES) {
    if (
      ['8th', '7th', '6th'].includes(avenue.label) &&
      Math.abs(x - avenue.x) < avenue.roadwayWidth / 2
    ) {
      return 0;
    }
  }
  for (const street of CROSS_STREETS) {
    if (
      street.number >= 41 &&
      street.number <= 48 &&
      Math.abs(z - street.z) < street.roadwayWidth / 2
    ) {
      return 0;
    }
  }
  // Broadway bed: roadway datum outside the bowtie; through the
  // bowtie (42nd-47th) the walk-area is raised to sidewalk height.
  const broadwayOffset =
    Math.abs(x - broadwayXAtZ(z)) *
    Math.cos((BROADWAY.angleFromAvenuesDeg * Math.PI) / 180);
  if (
    broadwayOffset < BROADWAY.roadwayWidth / 2 &&
    (z >= 0 || z <= -403.4)
  ) {
    return 0;
  }
  return CURB_HEIGHT;
};

/** Player spawn: 7th Ave just south of 42nd, looking grid-north up 7th. */
export const SPAWN: { x: number; z: number; headingDeg: number } = {
  x: -4,
  z: 14,
  headingDeg: 0,
};

/** Human-readable location, e.g. "7th Ave & W 44th St" / "Broadway, W 45th–46th". */
export const locationLabel = (x: number, z: number): string => {
  const nearestAvenue = AVENUES.reduce((best, a) =>
    Math.abs(a.x - x) < Math.abs(best.x - x) ? a : best,
  );
  const broadwayDist = Math.abs(x - broadwayXAtZ(z));
  const onBroadway = broadwayDist < Math.abs(nearestAvenue.x - x) && broadwayDist < 40;
  const nearestStreet = CROSS_STREETS.reduce((best, s) =>
    Math.abs(s.z - z) < Math.abs(best.z - z) ? s : best,
  );
  const streetPart =
    Math.abs(nearestStreet.z - z) < 16
      ? `& ${nearestStreet.name}`
      : (() => {
          // Bounding streets: nearest street south (larger z) and north
          // (smaller z) of the player.
          const south = CROSS_STREETS.filter((s) => s.z >= z).sort(
            (a, b) => a.z - b.z,
          )[0];
          const north = CROSS_STREETS.filter((s) => s.z <= z).sort(
            (a, b) => b.z - a.z,
          )[0];
          return south && north && south !== north
            ? `, ${north.name}–${south.name.replace('W ', '')}`
            : `near ${nearestStreet.name}`;
        })();
  return `${onBroadway ? 'Broadway' : `${nearestAvenue.label} Ave`} ${streetPart}`;
};
