/**
 * Regenerates every building flat file under src/buildings/ from NYC Open
 * Data, plus docs/footprint-map.svg and docs/verification-data.json.
 *
 *   npm run data:buildings
 *
 * Sources (accessed at run time; provenance is stamped into each file):
 *  - BUILDING footprints, dataset 5zhs-2jue: footprint MultiPolygon,
 *    height_roof (feet), BIN, BBL, construction year, feature code, name.
 *  - PLUTO, dataset 64uk-42ks: address, building class, floors, year built,
 *    joined on BBL (mappluto_bbl, falling back to base_bbl).
 *  - Street centrelines/widths are NOT refetched; they are the measured
 *    constants in src/city/grid.ts (derived from CSCL, dataset inkn-q76z).
 *
 * Curated names/tenants live in src/buildings/overrides.ts and are merged
 * here by BIN, so regeneration never wipes them. Do not hand-edit the
 * generated files; edit overrides.ts (or this script) and re-run.
 *
 * Classification: a building is "core" if its footprint centroid lies
 * between the 8th/6th Ave centrelines and the 48th/41st St centrelines,
 * "outside" if its centroid lies in the one-block ring beyond that
 * (9th–5th Ave, 49th–40th St). Footprints are never clipped. Only
 * footprints under 5 m² are excluded (counted in the stats output).
 *
 * Windows-safe paths throughout (fileURLToPath, never URL.pathname).
 */
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AVENUES,
  BROADWAY,
  BROADWAY_CENTRELINE,
  CORE_BOUNDS,
  CROSS_STREETS,
  PROJECTION,
  RING_BOUNDS,
  broadwayXAtZ,
  lonLatToGrid,
} from '../src/city/grid.ts';
import type { Vec2 } from '../src/city/grid.ts';
import {
  footprintArea,
  footprintBBox,
  footprintCentroid,
  pointInFootprint,
} from '../src/core/geometry.ts';
import type { FootprintPolygon, Ring } from '../src/core/geometry.ts';
import { BUILDING_OVERRIDES } from '../src/buildings/overrides.ts';
import type { BuildingRecord } from '../src/buildings/types.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ACCESSED = new Date().toISOString().slice(0, 10);
const FEET_TO_METRES = 0.3048;
const MIN_FOOTPRINT_AREA_M2 = 5;
const OWN_FILE_AREA_M2 = 800;
const OWN_FILE_HEIGHT_M = 60;

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

/** Inverse of lonLatToGrid, for computing the fetch bounding box. */
const gridToLonLat = (x: number, z: number): { lon: number; lat: number } => {
  const theta = (PROJECTION.gridAngleDeg * Math.PI) / 180;
  const gx = x + PROJECTION.offsetX;
  const gn = -(z + PROJECTION.offsetZ);
  const east = gx * Math.cos(theta) + gn * Math.sin(theta);
  const north = -gx * Math.sin(theta) + gn * Math.cos(theta);
  return {
    lon: PROJECTION.anchorLon + east / PROJECTION.metresPerDegreeLon,
    lat: PROJECTION.anchorLat + north / PROJECTION.metresPerDegreeLat,
  };
};

const fetchJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}`);
  return (await response.json()) as T;
};

const socrata = (dataset: string, params: Record<string, string>): string => {
  const query = new URLSearchParams(params);
  return `https://data.cityofnewyork.us/resource/${dataset}.json?${query.toString()}`;
};

interface RawBuilding {
  the_geom: { type: string; coordinates: number[][][][] };
  name?: string;
  bin?: string;
  base_bbl?: string;
  mappluto_bbl?: string;
  construction_year?: string;
  feature_code?: string;
  height_roof?: string;
}

interface RawPluto {
  bbl?: string;
  address?: string;
  bldgclass?: string;
  numfloors?: string;
  yearbuilt?: string;
  landmark?: string;
  ownername?: string;
}

// Fetch box: ring bounds expanded by 200 m so every ring footprint is whole.
const corners = [
  gridToLonLat(RING_BOUNDS.west - 200, RING_BOUNDS.north - 200),
  gridToLonLat(RING_BOUNDS.east + 200, RING_BOUNDS.north - 200),
  gridToLonLat(RING_BOUNDS.west - 200, RING_BOUNDS.south + 200),
  gridToLonLat(RING_BOUNDS.east + 200, RING_BOUNDS.south + 200),
];
const bbox = {
  north: Math.max(...corners.map((c) => c.lat)),
  south: Math.min(...corners.map((c) => c.lat)),
  west: Math.min(...corners.map((c) => c.lon)),
  east: Math.max(...corners.map((c) => c.lon)),
};
console.log(
  `fetch bbox lat ${bbox.south.toFixed(5)}..${bbox.north.toFixed(5)} ` +
    `lon ${bbox.west.toFixed(5)}..${bbox.east.toFixed(5)}`,
);

const rawBuildings = await fetchJson<RawBuilding[]>(
  socrata('5zhs-2jue', {
    $select:
      'the_geom,name,bin,base_bbl,mappluto_bbl,construction_year,feature_code,height_roof',
    $where: `within_box(the_geom,${bbox.north},${bbox.west},${bbox.south},${bbox.east})`,
    $limit: '10000',
  }),
);
const rawPluto = await fetchJson<RawPluto[]>(
  socrata('64uk-42ks', {
    $select: 'bbl,address,bldgclass,numfloors,yearbuilt,landmark,ownername',
    $where:
      `latitude between ${bbox.south} and ${bbox.north} ` +
      `AND longitude between ${bbox.west} and ${bbox.east}`,
    $limit: '10000',
  }),
);
console.log(`fetched ${rawBuildings.length} footprints, ${rawPluto.length} PLUTO lots`);

const normaliseBbl = (value: string | undefined): string | null => {
  if (!value) return null;
  const digits = String(value).split('.')[0]!.replace(/\D/g, '');
  return digits ? digits.padStart(10, '0') : null;
};
const plutoByBbl = new Map<string, RawPluto>();
for (const lot of rawPluto) {
  const bbl = normaliseBbl(lot.bbl);
  if (bbl) plutoByBbl.set(bbl, lot);
}

// ---------------------------------------------------------------------------
// Footprint cleanup
// ---------------------------------------------------------------------------

const round2 = (n: number): number => Math.round(n * 100) / 100;

const cleanRing = (coords: number[][]): Ring => {
  const points = coords.map(([lon, lat]) => {
    const p = lonLatToGrid(lon!, lat!);
    return [round2(p.x), round2(p.z)] as const;
  });
  const deduped = points.filter(
    (p, i) => i === 0 || p[0] !== points[i - 1]![0] || p[1] !== points[i - 1]![1],
  );
  // Remove closing duplicate.
  if (
    deduped.length > 1 &&
    deduped[0]![0] === deduped[deduped.length - 1]![0] &&
    deduped[0]![1] === deduped[deduped.length - 1]![1]
  ) {
    deduped.pop();
  }
  // Remove collinear points only (cross product ~0 and between neighbours).
  const simplified = deduped.filter((p, i) => {
    const prev = deduped[(i - 1 + deduped.length) % deduped.length]!;
    const next = deduped[(i + 1) % deduped.length]!;
    const cross =
      (p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]);
    return Math.abs(cross) > 0.01;
  });
  return simplified.length >= 3 ? simplified : deduped;
};

const cleanFootprint = (raw: RawBuilding): FootprintPolygon[] =>
  raw.the_geom.coordinates
    .map((polygon) => {
      const rings = polygon.map(cleanRing).filter((ring) => ring.length >= 3);
      return { outer: rings[0]!, holes: rings.slice(1) };
    })
    .filter((polygon) => polygon.outer !== undefined);

// ---------------------------------------------------------------------------
// Naming, colour, block description
// ---------------------------------------------------------------------------

const titleCaseAddress = (address: string): string =>
  address
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bAvenue Of The Americas\b/g, 'Avenue of the Americas')
    .replace(/\b(\d+)(St|Nd|Rd|Th)\b/g, (_m, n: string, suffix: string) =>
      `${n}${suffix.toLowerCase()}`,
    );

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

/** Muted facade palette; deterministic pick per building. */
const PALETTE = [
  '#b8a88f', '#a89a86', '#9aa3a8', '#8f9aa3', '#b09a8a', '#a3a58f',
  '#94897c', '#a8b0b5', '#b5a48e', '#8a9299', '#ac9c92', '#9da08c',
  '#b2a79b', '#939ea6', '#a5978b', '#8f8a7d',
] as const;

const hashString = (text: string): number => {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const colourFor = (id: string): string => PALETTE[hashString(id) % PALETTE.length]!;

/** Gap-fillers get a distinct desaturated slate family so they read as invented. */
const GAP_FILLER_PALETTE = ['#7d8a96', '#84929c', '#76838f', '#8a96a0'] as const;

const avenueSegment = (x: number): { label: string; key: string } => {
  const sorted = [...AVENUES].sort((a, b) => a.x - b.x);
  for (let i = 0; i < sorted.length - 1; i++) {
    if (x >= sorted[i]!.x && x <= sorted[i + 1]!.x) {
      return {
        label: `${sorted[i]!.label}–${sorted[i + 1]!.label} Ave`,
        key: `${sorted[i]!.label}-${sorted[i + 1]!.label}ave`,
      };
    }
  }
  return { label: 'outside 9th–5th Ave', key: 'outside-ave' };
};

const streetSegment = (z: number): { label: string; key: string } => {
  const sorted = [...CROSS_STREETS].sort((a, b) => a.z - b.z); // north to south
  for (let i = 0; i < sorted.length - 1; i++) {
    if (z >= sorted[i]!.z && z <= sorted[i + 1]!.z) {
      return {
        label: `W ${sorted[i]!.number}th–${sorted[i + 1]!.number}th St`.replace(
          /(\d+)th/g,
          (_m, n: string) => `${n}${n === '41' ? 'st' : n === '42' ? 'nd' : n === '43' ? 'rd' : 'th'}`,
        ),
        key: `w${sorted[i]!.number}-${sorted[i + 1]!.number}`,
      };
    }
  }
  return { label: 'outside W 40th–49th St', key: 'outside-st' };
};

const blockDescription = (centroid: Vec2): { label: string; key: string } => {
  const avenue = avenueSegment(centroid.x);
  const street = streetSegment(centroid.z);
  const nearBroadway = Math.abs(centroid.x - broadwayXAtZ(centroid.z)) < 55;
  return {
    label:
      `${street.label}, ${avenue.label}` +
      (nearBroadway ? ', Broadway frontage' : ''),
    key: `${street.key}-${avenue.key}`,
  };
};

// ---------------------------------------------------------------------------
// Real building records
// ---------------------------------------------------------------------------

interface ClassifiedRecord {
  record: BuildingRecord;
  centroid: Vec2;
  blockKey: string;
  ownFile: boolean;
  datasetName: string | null;
}

const stats = {
  fetched: rawBuildings.length,
  excludedTiny: 0,
  excludedOutsideRing: 0,
  estimatedHeights: 0,
  noAddress: 0,
};

const classified: ClassifiedRecord[] = [];

for (const raw of rawBuildings) {
  const footprint = cleanFootprint(raw);
  if (footprint.length === 0) continue;
  const area = footprintArea(footprint);
  const centroid = footprintCentroid(footprint);
  const inCore =
    centroid.x >= CORE_BOUNDS.west &&
    centroid.x <= CORE_BOUNDS.east &&
    centroid.z >= CORE_BOUNDS.north &&
    centroid.z <= CORE_BOUNDS.south;
  const inRing =
    centroid.x >= RING_BOUNDS.west &&
    centroid.x <= RING_BOUNDS.east &&
    centroid.z >= RING_BOUNDS.north &&
    centroid.z <= RING_BOUNDS.south;
  if (!inCore && !inRing) {
    stats.excludedOutsideRing++;
    continue;
  }
  if (area < MIN_FOOTPRINT_AREA_M2) {
    stats.excludedTiny++;
    continue;
  }

  const bin = raw.bin ? String(Math.trunc(Number(raw.bin))) : null;
  const bbl = normaliseBbl(raw.mappluto_bbl) ?? normaliseBbl(raw.base_bbl);
  const lot =
    (bbl ? plutoByBbl.get(bbl) : undefined) ??
    plutoByBbl.get(normaliseBbl(raw.base_bbl) ?? '');
  const override = bin ? BUILDING_OVERRIDES[bin] : undefined;
  const datasetName = raw.name?.trim() ? raw.name.trim() : null;
  const name = override?.name ?? datasetName;
  const address = lot?.address
    ? titleCaseAddress(lot.address.trim())
    : `Address not recorded (BIN ${bin ?? 'unknown'})`;
  if (!lot?.address) stats.noAddress++;

  const floors = lot?.numfloors ? Number(lot.numfloors) : null;
  const recordedFt = raw.height_roof ? Number(raw.height_roof) : 0;
  let heightFt: number;
  let heightSource: BuildingRecord['heightSource'];
  if (recordedFt > 0) {
    heightFt = recordedFt;
    heightSource = 'recorded';
  } else if (floors && floors > 0) {
    heightFt = (floors * 3.2) / FEET_TO_METRES;
    heightSource = 'estimated';
    stats.estimatedHeights++;
  } else {
    heightFt = 12 / FEET_TO_METRES;
    heightSource = 'estimated';
    stats.estimatedHeights++;
  }
  const heightM = heightFt * FEET_TO_METRES;

  const yearBuiltRaw = Number(raw.construction_year) || Number(lot?.yearbuilt) || 0;
  const block = blockDescription(centroid);
  const id = `bin-${bin ?? slugify(address)}`;

  const notes: string[] = [];
  if (override?.alsoKnownAs) notes.push(`Also known as ${override.alsoKnownAs}.`);
  if (datasetName && override?.name && datasetName !== override.name) {
    notes.push(
      `NYC BUILDING dataset name is "${datasetName}" (that field is not ` +
        `actively maintained and may be stale); curated name above wins.`,
    );
  } else if (datasetName && !override?.name) {
    notes.push(
      'Name is from the NYC BUILDING dataset, which is not actively ' +
        'maintained; verify before relying on it.',
    );
  }
  if (override?.features) notes.push(...override.features);
  if (override?.tenantSource) notes.push(`Name/tenant source: ${override.tenantSource}`);
  if (heightSource === 'estimated') {
    notes.push(
      floors && floors > 0
        ? `Roof height estimated from PLUTO floors (${floors} × 3.2 m); ` +
            'no height_roof in source data.'
        : 'Roof height is a 12 m default; no height_roof or floors in source data.',
    );
  }
  if (raw.feature_code && raw.feature_code !== '2100') {
    notes.push(
      `BUILDING feature_code ${raw.feature_code} (not the usual 2100); ` +
        'may be a structure, tower part, or under-construction footprint.',
    );
  }
  if (lot?.landmark) notes.push(`PLUTO landmark field: ${lot.landmark}.`);
  notes.push(
    'v1 model: single extrusion of the footprint to roof height; ' +
      'setbacks, spires, signs and facade detail are not modelled yet.',
  );

  const record: BuildingRecord = {
    id,
    zone: inCore ? 'core' : 'outside',
    source: 'nyc-open-data',
    name,
    address,
    bin,
    bbl,
    tenants: override?.tenants ?? [],
    formerTenants: override?.formerTenants ?? [],
    block: block.label,
    heightM: round2(heightM),
    heightFt: round2(heightFt),
    heightSource,
    footprintAreaM2: round2(area),
    yearBuilt: yearBuiltRaw > 0 ? yearBuiltRaw : null,
    buildingClass: lot?.bldgclass ?? null,
    floors: floors && floors > 0 ? floors : null,
    color: colourFor(id),
    footprint,
    notes,
  };

  const ownFile =
    override?.ownFile === true ||
    area >= OWN_FILE_AREA_M2 ||
    heightM >= OWN_FILE_HEIGHT_M ||
    (inCore && name !== null);

  classified.push({ record, centroid, blockKey: block.key, ownFile, datasetName });
}

classified.sort(
  (a, b) =>
    a.record.zone.localeCompare(b.record.zone) ||
    a.blockKey.localeCompare(b.blockKey) ||
    a.record.address.localeCompare(b.record.address) ||
    a.record.id.localeCompare(b.record.id),
);

const coreRecords = classified.filter((c) => c.record.zone === 'core');
const outsideRecords = classified.filter((c) => c.record.zone === 'outside');
console.log(
  `classified core=${coreRecords.length} outside=${outsideRecords.length} ` +
    `excludedTiny=${stats.excludedTiny} outsideRing=${stats.excludedOutsideRing} ` +
    `estimatedHeights=${stats.estimatedHeights} noAddress=${stats.noAddress}`,
);

// ---------------------------------------------------------------------------
// Gap-filler buildings (fictional; seal every street exit of the closed grid)
// ---------------------------------------------------------------------------

const median = (values: number[]): number => {
  if (values.length === 0) return 30;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};

const contextualHeight = (centre: Vec2, seed: string): number => {
  const neighbours = classified
    .filter((c) => Math.hypot(c.centroid.x - centre.x, c.centroid.z - centre.z) < 130)
    .map((c) => c.record.heightM);
  const base = Math.max(18, Math.min(90, median(neighbours)));
  const variation = 0.85 + (hashString(seed) % 40) / 100; // 0.85–1.24
  return round2(base * variation);
};

const rectangleFootprint = (
  centre: Vec2,
  widthX: number,
  depthZ: number,
  rotationDeg = 0,
): FootprintPolygon[] => {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners: [number, number][] = [
    [-widthX / 2, -depthZ / 2],
    [widthX / 2, -depthZ / 2],
    [widthX / 2, depthZ / 2],
    [-widthX / 2, depthZ / 2],
  ];
  return [
    {
      outer: corners.map(([lx, lz]) => [
        round2(centre.x + lx * cos - lz * sin),
        round2(centre.z + lx * sin + lz * cos),
      ]) as Ring,
      holes: [],
    },
  ];
};

interface GapFillerSpec {
  slug: string;
  seals: string;
  centre: Vec2;
  widthX: number;
  depthZ: number;
  rotationDeg?: number;
  edge: 'north' | 'south' | 'west' | 'east';
}

const FILLER_DEPTH = 24;
const gapSpecs: GapFillerSpec[] = [];

const avenueByLabel = (label: string) => AVENUES.find((a) => a.label === label)!;
const streetByNumber = (n: number) => CROSS_STREETS.find((s) => s.number === n)!;

// Avenues terminate at 48th (north) and 41st (south).
for (const label of ['8th', '7th', '6th']) {
  const avenue = avenueByLabel(label);
  const north = streetByNumber(48);
  const south = streetByNumber(41);
  gapSpecs.push({
    slug: `${label}-ave-north-of-48th`,
    seals: `${avenue.name} exit north of W 48th St`,
    centre: { x: avenue.x, z: north.z - north.rowWidth / 2 - FILLER_DEPTH / 2 },
    widthX: avenue.rowWidth,
    depthZ: FILLER_DEPTH,
    edge: 'north',
  });
  gapSpecs.push({
    slug: `${label}-ave-south-of-41st`,
    seals: `${avenue.name} exit south of W 41st St`,
    centre: { x: avenue.x, z: south.z + south.rowWidth / 2 + FILLER_DEPTH / 2 },
    widthX: avenue.rowWidth,
    depthZ: FILLER_DEPTH,
    edge: 'south',
  });
}

// Cross streets terminate at 8th Ave (west) and 6th Ave (east).
for (let n = 41; n <= 48; n++) {
  const street = streetByNumber(n);
  const west = avenueByLabel('8th');
  const east = avenueByLabel('6th');
  gapSpecs.push({
    slug: `w${n}th-west-of-8th`.replace(/(\d+)th/, (_m, d: string) =>
      `${d}${d === '41' ? 'st' : d === '42' ? 'nd' : d === '43' ? 'rd' : 'th'}`,
    ),
    seals: `${street.name} exit west of 8th Avenue`,
    centre: { x: west.x - west.rowWidth / 2 - FILLER_DEPTH / 2, z: street.z },
    widthX: FILLER_DEPTH,
    depthZ: street.rowWidth,
    edge: 'west',
  });
  gapSpecs.push({
    slug: `w${n}th-east-of-6th`.replace(/(\d+)th/, (_m, d: string) =>
      `${d}${d === '41' ? 'st' : d === '42' ? 'nd' : d === '43' ? 'rd' : 'th'}`,
    ),
    seals: `${street.name} exit east of 6th Avenue`,
    centre: { x: east.x + east.rowWidth / 2 + FILLER_DEPTH / 2, z: street.z },
    widthX: FILLER_DEPTH,
    depthZ: street.rowWidth,
    edge: 'east',
  });
}

// Broadway exits at 48th (north) and 41st (south), rotated along Broadway.
const broadwayAngleDeg = Math.atan2(
  BROADWAY_CENTRELINE[0]!.x - BROADWAY_CENTRELINE[BROADWAY_CENTRELINE.length - 1]!.x,
  BROADWAY_CENTRELINE[0]!.z - BROADWAY_CENTRELINE[BROADWAY_CENTRELINE.length - 1]!.z,
) * (180 / Math.PI);
for (const [edge, streetNumber, direction] of [
  ['north', 48, -1],
  ['south', 41, 1],
] as const) {
  const street = streetByNumber(streetNumber);
  const bx = broadwayXAtZ(street.z);
  const rad = (broadwayAngleDeg * Math.PI) / 180;
  const offset = street.rowWidth / 2 + FILLER_DEPTH / 2;
  gapSpecs.push({
    slug: `broadway-${edge}-of-${streetNumber}${streetNumber === 41 ? 'st' : 'th'}`,
    seals: `Broadway exit ${edge} of ${street.name}`,
    centre: {
      x: bx + Math.sin(rad) * offset * direction,
      z: street.z + Math.cos(rad) * offset * direction,
    },
    widthX: BROADWAY.rowWidth,
    depthZ: FILLER_DEPTH,
    rotationDeg: broadwayAngleDeg,
    edge,
  });
}

const gapFillers: ClassifiedRecord[] = gapSpecs.map((spec) => {
  const footprint = rectangleFootprint(spec.centre, spec.widthX, spec.depthZ, spec.rotationDeg);
  const heightM = contextualHeight(spec.centre, spec.slug);
  const record: BuildingRecord = {
    id: `gap-${spec.slug}`,
    zone: 'gap-filler',
    source: 'fictional-gap-filler',
    name: `Gap-filler sealing ${spec.seals}`,
    address: `Fictional building across ${spec.seals} (no real address)`,
    bin: null,
    bbl: null,
    tenants: [],
    formerTenants: [],
    block: spec.seals,
    heightM,
    heightFt: round2(heightM / FEET_TO_METRES),
    heightSource: 'estimated',
    footprintAreaM2: round2(footprintArea(footprint)),
    yearBuilt: null,
    buildingClass: null,
    floors: null,
    color: GAP_FILLER_PALETTE[hashString(spec.slug) % GAP_FILLER_PALETTE.length]!,
    footprint,
    notes: [
      'FICTIONAL building invented for Brave Square: the closed grid ' +
        `terminates the street here, so this facade seals the ${spec.seals}.`,
      'It has no real tenants, address, BIN or BBL. Height is contextual ' +
        '(median of nearby real buildings, varied deterministically).',
      'Refinement: give it a plausible facade/signage, or replace it with ' +
        'an extension of a neighbouring real building.',
    ],
  };
  return {
    record,
    centroid: spec.centre,
    blockKey: `${spec.edge}-edge`,
    ownFile: false,
    datasetName: null,
  };
});

// Measure filler overlap with accurate buildings (1 m point sampling).
const fillerOverlaps: { id: string; overlapM2: number; withId: string }[] = [];
for (const filler of gapFillers) {
  const box = footprintBBox(filler.record.footprint);
  for (const other of classified) {
    const otherBox = footprintBBox(other.record.footprint);
    if (
      otherBox.maxX < box.minX || otherBox.minX > box.maxX ||
      otherBox.maxZ < box.minZ || otherBox.minZ > box.maxZ
    ) continue;
    let overlap = 0;
    for (let x = Math.ceil(box.minX); x <= box.maxX; x += 1) {
      for (let z = Math.ceil(box.minZ); z <= box.maxZ; z += 1) {
        if (
          pointInFootprint(x, z, filler.record.footprint) &&
          pointInFootprint(x, z, other.record.footprint)
        ) overlap++;
      }
    }
    if (overlap > 0) {
      fillerOverlaps.push({ id: filler.record.id, overlapM2: overlap, withId: other.record.id });
    }
  }
}
console.log(
  `gap-fillers=${gapFillers.length} overlaps=${fillerOverlaps.length}` +
    (fillerOverlaps.length
      ? ` (${fillerOverlaps.map((o) => `${o.id}∩${o.withId}=${o.overlapM2}m²`).join(', ')})`
      : ''),
);
