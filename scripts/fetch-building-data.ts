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
 * Note on datasets: "Building Footprints (Map)" (jh45-qr5r) is only a map
 * visualisation asset (0 columns of its own; its resource endpoint returns
 * [{}]) over this same BUILDING dataset, with an identical rowsUpdatedAt.
 * We query the underlying dataset 5zhs-2jue directly via Socrata.
 *
 * Per-address lookup (verified 2026-12-15 for One Times Square):
 *   1. Address -> BBL via PLUTO (filter borough: the same address exists
 *      in Brooklyn):
 *      https://data.cityofnewyork.us/resource/64uk-42ks.json
 *        ?$select=bbl,address,borough
 *        &$where=address like '%1475 BROADWAY%' AND borough='MN'
 *      -> BBL 1009950001.
 *   2. BBL/BIN -> footprint + height:
 *      https://data.cityofnewyork.us/resource/5zhs-2jue.json
 *        ?$select=bin,base_bbl,height_roof,construction_year,the_geom
 *        &$where=base_bbl='1009950001'   (or bin=1022581)
 *      -> BIN 1022581, height_roof 337 ft, 1 polygon, 9 vertices.
 *   3. Or point lookup:
 *        ?$where=intersects(the_geom,'POINT(-73.98652 40.75629)')
 *      -> BIN 1022581. (NYC GeoSearch also resolves address -> BBL/BIN.)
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
// Larger/familiar properties get their own file; smaller ones are grouped
// by block into split-ready files. Named core buildings (theatres, hotels)
// and override-flagged landmarks always get their own file.
const OWN_FILE_AREA_M2 = 1200;
const OWN_FILE_HEIGHT_M = 75;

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
      const south = sorted[i + 1]!.number;
      const north = sorted[i]!.number;
      const ordinal = (n: number): string =>
        `${n}${n === 41 ? 'st' : n === 42 ? 'nd' : n === 43 ? 'rd' : 'th'}`;
      return {
        label: `W ${ordinal(south)}–${ordinal(north)} St`,
        key: `w${south}-${north}`,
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
// If a real building already occupies most of a filler footprint (e.g. the
// Port Authority Bus Terminal spans the W 41st St corridor west of 8th Ave),
// the exit is already sealed by that facade: drop the fictional filler and
// rely on the real building plus the invisible boundary wall.
const exitsSealedByRealBuildings: string[] = [];
for (let i = gapFillers.length - 1; i >= 0; i--) {
  const filler = gapFillers[i]!;
  const totalOverlap = fillerOverlaps
    .filter((o) => o.id === filler.record.id)
    .reduce((sum, o) => sum + o.overlapM2, 0);
  if (totalOverlap > 0.6 * filler.record.footprintAreaM2) {
    exitsSealedByRealBuildings.push(
      `${filler.record.id} (${totalOverlap} m² of ${filler.record.footprintAreaM2} m² ` +
        'already occupied by a real building)',
    );
    gapFillers.splice(i, 1);
  }
}
console.log(
  `gap-fillers=${gapFillers.length} overlaps=${fillerOverlaps.length} ` +
    `sealedByReal=${exitsSealedByRealBuildings.length}` +
    (fillerOverlaps.length
      ? ` (${fillerOverlaps.map((o) => `${o.id}∩${o.withId}=${o.overlapM2}m²`).join(', ')})`
      : ''),
);

// ---------------------------------------------------------------------------
// File emission
// ---------------------------------------------------------------------------

const ZONE_LABEL: Record<BuildingRecord['zone'], string> = {
  core: 'core grid (41st–48th St, 8th–6th Ave)',
  outside: 'outside ring (one block beyond the core grid)',
  'gap-filler': 'gap-filler (fictional, seals a street exit)',
};

const wrapComment = (lines: string[]): string =>
  lines
    .flatMap((line) => {
      if (line.length <= 76) return [line];
      const indent = line.match(/^\s*(?:-\s)?/)?.[0] ?? '';
      const continuation = ' '.repeat(indent.length);
      const words = line.slice(indent.length).trim().split(' ');
      const wrapped: string[] = [];
      let current = indent;
      for (const word of words) {
        if (current.trim() && current.length + word.length + 1 > 76) {
          wrapped.push(current);
          current = continuation + word;
        } else {
          current =
            current === indent || current === continuation
              ? current + word
              : `${current} ${word}`;
        }
      }
      if (current.trim()) wrapped.push(current);
      return wrapped;
    })
    .map((line) => (line ? ` * ${line}` : ' *'))
    .join('\n');

/** Detailed documentation block that travels with each record. */
const recordComment = (record: BuildingRecord): string => {
  const title = record.name ?? record.address;
  const lines: string[] = [
    `${title} — ${record.address}`,
    '',
    `Zone: ${ZONE_LABEL[record.zone]}`,
    `Location: ${record.block}`,
  ];
  if (record.bin) lines.push(`BIN: ${record.bin}   BBL: ${record.bbl ?? 'unknown'}`);
  lines.push(
    `Roof height: ${record.heightM} m (${record.heightFt} ft, ${record.heightSource})`,
    `Footprint area: ${record.footprintAreaM2} m²` +
      (record.floors ? `   Floors (PLUTO): ${record.floors}` : ''),
  );
  if (record.yearBuilt) lines.push(`Year built: ${record.yearBuilt}`);
  if (record.buildingClass) {
    lines.push(`PLUTO building class: ${record.buildingClass}`);
  }
  lines.push(
    record.tenants.length > 0
      ? `Tenants/occupants (verified): ${record.tenants.join('; ')}`
      : record.source === 'fictional-gap-filler'
        ? 'Tenants: none — fictional building, no real tenants.'
        : 'Tenants: not recorded in source data.',
  );
  if (record.formerTenants.length > 0) {
    lines.push(`Former tenants: ${record.formerTenants.join('; ')}`);
  }
  lines.push('', 'Notes:');
  for (const note of record.notes) lines.push(`  - ${note}`);
  lines.push(
    '',
    record.source === 'fictional-gap-filler'
      ? 'Source: invented by scripts/fetch-building-data.ts (gap-filler).'
      : `Sources: NYC Open Data BUILDING (5zhs-2jue) footprint + height_roof; ` +
          `PLUTO (64uk-42ks) address/class/floors. Accessed ${ACCESSED}.`,
    'Generated file — do not hand-edit. Curated name/tenant changes go in',
    'src/buildings/overrides.ts, then re-run `npm run data:buildings`.',
  );
  return `/**\n${wrapComment(lines)}\n */`;
};

const ringLiteral = (ring: Ring): string =>
  `[${ring.map(([x, z]) => `[${x}, ${z}]`).join(', ')}]`;

const recordLiteral = (record: BuildingRecord): string => {
  const footprint = record.footprint
    .map(
      (poly) =>
        `    { outer: ${ringLiteral(poly.outer)}, holes: [${poly.holes
          .map(ringLiteral)
          .join(', ')}] },`,
    )
    .join('\n');
  const json = (value: unknown): string => JSON.stringify(value);
  return `{
  id: ${json(record.id)},
  zone: ${json(record.zone)},
  source: ${json(record.source)},
  name: ${json(record.name)},
  address: ${json(record.address)},
  bin: ${json(record.bin)},
  bbl: ${json(record.bbl)},
  tenants: ${json(record.tenants)},
  formerTenants: ${json(record.formerTenants)},
  block: ${json(record.block)},
  heightM: ${record.heightM},
  heightFt: ${record.heightFt},
  heightSource: ${json(record.heightSource)},
  footprintAreaM2: ${record.footprintAreaM2},
  yearBuilt: ${json(record.yearBuilt)},
  buildingClass: ${json(record.buildingClass)},
  floors: ${json(record.floors)},
  color: ${json(record.color)},
  footprint: [
${footprint}
  ],
  notes: ${json(record.notes)},
}`;
};

const GENERATED_BANNER =
  '// GENERATED by scripts/fetch-building-data.ts — do not hand-edit.\n' +
  '// Curated names/tenants: src/buildings/overrides.ts. Regenerate: npm run data:buildings\n';

interface EmittedFile {
  /** Path relative to src/buildings/, e.g. "core/one-times-square-bin-1022581.ts". */
  relativePath: string;
  zone: BuildingRecord['zone'];
  exportName: 'building' | 'buildings';
  recordCount: number;
  /** Tallest record in the file, for recognizability ordering. */
  maxHeightM: number;
  /** BINs declared in the file. */
  bins: (string | null)[];
}

/**
 * Build/commit order is most-recognizable first: iconic bowtie landmarks,
 * then other large core towers/theatres/hotels by height, then grouped
 * core properties, then outside-ring buildings (notable/large first),
 * then grouped outside properties, and gap-fillers last. The registry is
 * sorted this way so milestone commits can follow the same sequence.
 */
const LANDMARK_BIN_ORDER: readonly string[] = [
  '1022581', // One Times Square
  '1024686', // 3 Times Square (Thomson Reuters)
  '1085682', // 4 Times Square (Nasdaq / formerly Condé Nast)
  '1024656', // 5 Times Square (formerly EY)
  '1086069', // 7 Times Square (Times Square Tower)
  '1022573', // 8 Times Square (WeWork / Foot Locker)
  '1024757', // 2 Times Square (Renaissance Hotel)
  '1022610', // 1500 Broadway (formerly ABC / Good Morning America)
  '1024714', // 1515 Broadway (Paramount / Minskoff Theatre)
  '1024727', // 1535 Broadway (Marriott Marquis)
  '1076844', // 1540 Broadway (formerly Bertelsmann)
  '1022661', // 1560 Broadway (Actors' Equity)
  '1076193', // 1585 Broadway (Morgan Stanley)
  '1022579', // Knickerbocker Hotel (6 Times Square)
  '1022569', // 1441 Broadway (10 Times Square, outside ring south)
  '1087268', // Bank of America Tower (1111 Avenue of the Americas)
  '1024742', // W New York – Times Square
  '1024665', // Hilton New York Times Square
  '1024711', // Row NYC Hotel
  '1083268', // Port Authority Bus Terminal (outside ring west)
  '1034194', // New York Public Library (outside ring east)
];

const emitted: EmittedFile[] = [];
const buildingsDir = join(ROOT, 'src', 'buildings');
for (const zoneDir of ['core', 'outside', 'gap-fillers']) {
  const dir = join(buildingsDir, zoneDir);
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
}

const emitOwnFile = (item: ClassifiedRecord): void => {
  const { record } = item;
  const zoneDir = record.zone === 'core' ? 'core' : 'outside';
  const slug = `${slugify(record.name ?? record.address)}-${record.id}`;
  const relativePath = `${zoneDir}/${slug}.ts`;
  const content =
    `${GENERATED_BANNER}\nimport type { BuildingRecord } from '../types.ts';\n\n` +
    `${recordComment(record)}\nexport const building: BuildingRecord = ${recordLiteral(record)};\n`;
  writeFileSync(join(buildingsDir, relativePath), content);
  emitted.push({
    relativePath,
    zone: record.zone,
    exportName: 'building',
    recordCount: 1,
    maxHeightM: record.heightM,
    bins: [record.bin],
  });
};

const emitGroupedFile = (
  zone: BuildingRecord['zone'],
  fileSlug: string,
  items: ClassifiedRecord[],
  heading: string,
): void => {
  const zoneDir =
    zone === 'core' ? 'core' : zone === 'outside' ? 'outside' : 'gap-fillers';
  const relativePath = `${zoneDir}/${fileSlug}.ts`;
  const index = items
    .map(
      (item, i) =>
        ` *   ${i + 1}. ${item.record.name ?? item.record.address} — ` +
        `${item.record.address}` +
        (item.record.bin ? ` (BIN ${item.record.bin})` : '') +
        `, ${item.record.heightM} m`,
    )
    .join('\n');
  const header =
    `/**\n${wrapComment([
      heading,
      '',
      `This grouped file declares ${items.length} distinct properties, each as a ` +
        'standalone split-ready BuildingRecord with its own documentation block.',
      'To split: move a record (with its comment) into its own file unchanged ' +
        'and export it as `building`; then update src/buildings/registry.ts ' +
        '(or add the building to overrides.ts with ownFile: true and regenerate).',
      '',
      'Properties in this file:',
      ...index.split('\n').map((line) => line.replace(/^ \* /, '')),
    ])}\n */`;
  const body = items
    .map((item) => `${recordComment(item.record)}\n  ${recordLiteral(item.record).replace(/\n/g, '\n  ')},`)
    .join('\n\n');
  const content =
    `${GENERATED_BANNER}\nimport type { BuildingRecord } from '../types.ts';\n\n` +
    `${header}\nexport const buildings: BuildingRecord[] = [\n${body}\n];\n`;
  writeFileSync(join(buildingsDir, relativePath), content);
  emitted.push({
    relativePath,
    zone,
    exportName: 'buildings',
    recordCount: items.length,
    maxHeightM: Math.max(...items.map((item) => item.record.heightM)),
    bins: items.map((item) => item.record.bin),
  });
};

for (const item of classified) {
  if (item.ownFile) emitOwnFile(item);
}
const groupedByBlock = new Map<string, ClassifiedRecord[]>();
for (const item of classified) {
  if (item.ownFile) continue;
  const key = `${item.record.zone}/${item.blockKey}`;
  groupedByBlock.set(key, [...(groupedByBlock.get(key) ?? []), item]);
}
for (const [key, items] of [...groupedByBlock.entries()].sort()) {
  const [zone, blockKey] = key.split('/') as [BuildingRecord['zone'], string];
  emitGroupedFile(
    zone,
    `block-${blockKey}`,
    items,
    `Smaller properties, ${items[0]!.record.block} (${ZONE_LABEL[zone]}).`,
  );
}
const gapByEdge = new Map<string, ClassifiedRecord[]>();
for (const item of gapFillers) {
  gapByEdge.set(item.blockKey, [...(gapByEdge.get(item.blockKey) ?? []), item]);
}
for (const [edgeKey, items] of [...gapByEdge.entries()].sort()) {
  emitGroupedFile(
    'gap-filler',
    edgeKey,
    items,
    `FICTIONAL gap-filler buildings sealing the ${edgeKey.replace('-edge', '')} ` +
      'street exits of the closed grid. None of these exist in reality.',
  );
}

// Sort most-recognizable first (see LANDMARK_BIN_ORDER).
const emittedPhase = (file: EmittedFile): number => {
  const isLandmark = file.bins.some(
    (bin) => bin !== null && LANDMARK_BIN_ORDER.includes(bin),
  );
  if (file.zone === 'core' && file.exportName === 'building') {
    return isLandmark ? 0 : 1;
  }
  if (file.zone === 'core') return 2;
  if (file.zone === 'outside' && file.exportName === 'building') return 3;
  if (file.zone === 'outside') return 4;
  return 5; // gap-fillers last
};
emitted.sort((a, b) => {
  const phaseDiff = emittedPhase(a) - emittedPhase(b);
  if (phaseDiff !== 0) return phaseDiff;
  const landmarkIndex = (file: EmittedFile): number => {
    const indices = file.bins
      .map((bin) => (bin ? LANDMARK_BIN_ORDER.indexOf(bin) : -1))
      .filter((index) => index >= 0);
    return indices.length > 0 ? Math.min(...indices) : Number.MAX_SAFE_INTEGER;
  };
  const landmarkDiff = landmarkIndex(a) - landmarkIndex(b);
  if (landmarkDiff !== 0) return landmarkDiff;
  return b.maxHeightM - a.maxHeightM || a.relativePath.localeCompare(b.relativePath);
});

// Registry -------------------------------------------------------------------
const registryImports = emitted
  .map(
    (file, i) =>
      `import { ${file.exportName} as import${i} } from './${file.relativePath}';`,
  )
  .join('\n');
const registryList = (zone: BuildingRecord['zone']): string =>
  emitted
    .map((file, i) => ({ file, i }))
    .filter(({ file }) => file.zone === zone)
    .map(({ file, i }) =>
      file.exportName === 'building' ? `  import${i},` : `  ...import${i},`,
    )
    .join('\n');
writeFileSync(
  join(buildingsDir, 'registry.ts'),
  `${GENERATED_BANNER}\n` +
    `// Import order is most-recognizable first: iconic landmarks, large core\n` +
    `// towers/theatres/hotels, grouped core properties, outside-ring\n` +
    `// buildings (notable/large first), grouped outside properties, and\n` +
    `// gap-fillers last — the same sequence used for milestone commits.\n` +
    `import type { BuildingRecord } from './types.ts';\n${registryImports}\n\n` +
    `/** Every real building inside the closed grid (41st–48th, 8th–6th). */\n` +
    `export const CORE_BUILDINGS: readonly BuildingRecord[] = [\n${registryList('core')}\n];\n\n` +
    `/** Accurate buildings in the one-block ring just outside the grid. */\n` +
    `export const OUTSIDE_BUILDINGS: readonly BuildingRecord[] = [\n${registryList('outside')}\n];\n\n` +
    `/** Fictional buildings sealing the street exits of the closed grid. */\n` +
    `export const GAP_FILLER_BUILDINGS: readonly BuildingRecord[] = [\n${registryList('gap-filler')}\n];\n\n` +
    `export const ALL_BUILDINGS: readonly BuildingRecord[] = [\n` +
    `  ...CORE_BUILDINGS,\n  ...OUTSIDE_BUILDINGS,\n  ...GAP_FILLER_BUILDINGS,\n];\n`,
);

const ownFiles = emitted.filter((f) => f.exportName === 'building').length;
const groupedFiles = emitted.length - ownFiles;
console.log(
  `emitted ${emitted.length} building files (${ownFiles} own-file, ${groupedFiles} grouped) + registry.ts`,
);

// ---------------------------------------------------------------------------
// Top-down footprint map (SVG) for visual verification
// ---------------------------------------------------------------------------

const svgEscape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pathFor = (footprint: readonly FootprintPolygon[]): string =>
  footprint
    .flatMap((poly) => [poly.outer, ...poly.holes])
    .map(
      (ring) =>
        `M${ring.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' L')} Z`,
    )
    .join(' ');

const mapMinX = RING_BOUNDS.west - 60;
const mapMaxX = RING_BOUNDS.east + 60;
const mapMinZ = RING_BOUNDS.north - 60;
const mapMaxZ = RING_BOUNDS.south + 60;
const roadRects = [
  ...AVENUES.map(
    (a) =>
      `<rect x="${a.x - a.roadwayWidth / 2}" y="${mapMinZ}" width="${a.roadwayWidth}" ` +
      `height="${mapMaxZ - mapMinZ}" fill="#3c4043"/>`,
  ),
  ...CROSS_STREETS.map(
    (s) =>
      `<rect x="${mapMinX}" y="${s.z - s.roadwayWidth / 2}" width="${mapMaxX - mapMinX}" ` +
      `height="${s.roadwayWidth}" fill="#3c4043"/>`,
  ),
].join('\n');
const broadwayPath =
  `M${BROADWAY_CENTRELINE.map((p) => `${p.x},${p.z}`).join(' L')}`;
const buildingPaths = (items: ClassifiedRecord[], fill: string): string =>
  items
    .map(
      (item) =>
        `<path d="${pathFor(item.record.footprint)}" fill="${fill}" fill-rule="evenodd" ` +
        `stroke="#222" stroke-width="0.4"><title>${svgEscape(
          `${item.record.name ?? item.record.address} (${item.record.heightM} m)`,
        )}</title></path>`,
    )
    .join('\n');
const labels = [
  ...AVENUES.map(
    (a) =>
      `<text x="${a.x}" y="${CORE_BOUNDS.south + 34}" fill="#111" font-size="17" ` +
      `text-anchor="middle" font-weight="bold">${a.label} Ave</text>`,
  ),
  ...CROSS_STREETS.filter((s) => s.number >= 41 && s.number <= 48).map(
    (s) =>
      `<text x="${CORE_BOUNDS.west - 14}" y="${s.z + 5}" fill="#111" font-size="15" ` +
      `text-anchor="end" font-weight="bold">${s.name}</text>`,
  ),
  `<text x="${broadwayXAtZ(-300) + 16}" y="-300" fill="#7a1f1f" font-size="17" ` +
    `font-weight="bold" transform="rotate(76 ${broadwayXAtZ(-300) + 16} -300)">Broadway</text>`,
].join('\n');

mkdirSync(join(ROOT, 'docs'), { recursive: true });
writeFileSync(
  join(ROOT, 'docs', 'footprint-map.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${mapMinX} ${mapMinZ} ` +
    `${mapMaxX - mapMinX} ${mapMaxZ - mapMinZ}" font-family="sans-serif">\n` +
    `<rect x="${mapMinX}" y="${mapMinZ}" width="${mapMaxX - mapMinX}" ` +
    `height="${mapMaxZ - mapMinZ}" fill="#cfd4d1"/>\n${roadRects}\n` +
    `<path d="${broadwayPath}" fill="none" stroke="#3c4043" ` +
    `stroke-width="${BROADWAY.roadwayWidth}"/>\n` +
    `${buildingPaths(outsideRecords, '#9fb3c8')}\n` +
    `${buildingPaths(coreRecords, '#e0a458')}\n` +
    `${buildingPaths(gapFillers, '#c0392b')}\n` +
    `<rect x="${CORE_BOUNDS.west}" y="${CORE_BOUNDS.north}" ` +
    `width="${CORE_BOUNDS.east - CORE_BOUNDS.west}" ` +
    `height="${CORE_BOUNDS.south - CORE_BOUNDS.north}" fill="none" ` +
    `stroke="#111" stroke-width="2.5" stroke-dasharray="10 6"/>\n${labels}\n</svg>\n`,
);

// ---------------------------------------------------------------------------
// Verification stats
// ---------------------------------------------------------------------------

const heightStats = (items: ClassifiedRecord[]) => {
  const heights = items.map((i) => i.record.heightM).sort((a, b) => a - b);
  return {
    count: items.length,
    minM: heights[0] ?? 0,
    medianM: heights[Math.floor(heights.length / 2)] ?? 0,
    maxM: heights[heights.length - 1] ?? 0,
    footprintAreaM2: Math.round(
      items.reduce((sum, i) => sum + i.record.footprintAreaM2, 0),
    ),
  };
};
const verification = {
  accessed: ACCESSED,
  sources: {
    building: 'NYC Open Data BUILDING 5zhs-2jue',
    pluto: 'NYC Open Data PLUTO 64uk-42ks',
    centrelines: 'NYC Street Centerline inkn-q76z (constants in src/city/grid.ts)',
  },
  fetchBbox: bbox,
  fetchedFootprints: stats.fetched,
  excludedTinyUnder5m2: stats.excludedTiny,
  excludedOutsideRing: stats.excludedOutsideRing,
  estimatedHeights: stats.estimatedHeights,
  buildingsWithoutPlutoAddress: stats.noAddress,
  core: heightStats(coreRecords),
  outside: heightStats(outsideRecords),
  gapFillers: heightStats(gapFillers),
  gapFillerOverlaps: fillerOverlaps,
  exitsSealedByRealBuildings,
  buildingFiles: {
    total: emitted.length,
    ownFile: ownFiles,
    grouped: groupedFiles,
    coreFiles: emitted.filter((f) => f.zone === 'core').length,
    outsideFiles: emitted.filter((f) => f.zone === 'outside').length,
    gapFillerFiles: emitted.filter((f) => f.zone === 'gap-filler').length,
  },
  namedBuildings: classified.filter((c) => c.record.name).length,
  buildingsWithVerifiedTenants: classified.filter((c) => c.record.tenants.length > 0)
    .length,
  grid: {
    coreWidthM: round2(CORE_BOUNDS.east - CORE_BOUNDS.west),
    coreLengthM: round2(CORE_BOUNDS.south - CORE_BOUNDS.north),
    avenueSpacingM: AVENUES.slice(1).map((a, i) => round2(a.x - AVENUES[i]!.x)),
    crossStreetSpacingM: CROSS_STREETS.slice(1).map((s, i) =>
      round2(Math.abs(s.z - CROSS_STREETS[i]!.z)),
    ),
    broadwayAngleFromAvenuesDeg: BROADWAY.angleFromAvenuesDeg,
    gridAngleEastOfTrueNorthDeg: PROJECTION.gridAngleDeg,
  },
};
writeFileSync(
  join(ROOT, 'docs', 'verification-data.json'),
  `${JSON.stringify(verification, null, 2)}\n`,
);
console.log(JSON.stringify(verification, null, 2));
