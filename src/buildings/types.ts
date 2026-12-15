import type { FootprintPolygon } from '../core/geometry.ts';

export type { FootprintPolygon };

/** Where a building record came from. */
export type BuildingSource =
  /** Real footprint + roof height from NYC Open Data BUILDING (5zhs-2jue). */
  | 'nyc-open-data'
  /** Invented building sealing a street exit of the closed grid. No real tenants. */
  | 'fictional-gap-filler';

export type BuildingZone = 'core' | 'outside' | 'gap-filler';

/**
 * One distinct property. Every building file — own-file or grouped —
 * declares records in exactly this shape, so a grouped file can be split
 * into one file per record by moving each record (with its comment block)
 * unchanged.
 *
 * Coordinates are local grid metres (see src/city/grid.ts): footprint
 * rings are [x, z] pairs, x grid-east, z grid-south, origin at 7th & 42nd.
 */
export interface BuildingRecord {
  /** Stable id: `bin-<BIN>` for real buildings, `gap-<slug>` for fillers. */
  id: string;
  zone: BuildingZone;
  source: BuildingSource;
  /** Common/official building name, or null if none is verified. */
  name: string | null;
  /** Street address (PLUTO), or a description for gap-fillers. */
  address: string;
  /** NYC Building Identification Number, null for gap-fillers. */
  bin: string | null;
  /** Borough-Block-Lot (10 digits), null for gap-fillers. */
  bbl: string | null;
  /** Verified current tenants/occupants. Empty = not recorded in source data. */
  tenants: readonly string[];
  /** Verified former tenants, labelled as former wherever displayed. */
  formerTenants: readonly string[];
  /** Block/location description, e.g. "W 44th–45th St, 7th–6th Ave". */
  block: string;
  /** Roof height in metres (single extrusion height in v1). */
  heightM: number;
  /** Roof height in feet as recorded/converted. */
  heightFt: number;
  /** 'recorded' = NYC height_roof; 'estimated' = floors × 3.2 m or default. */
  heightSource: 'recorded' | 'estimated';
  /** Footprint area, m². */
  footprintAreaM2: number;
  yearBuilt: number | null;
  /** PLUTO building class code, e.g. "O4" office, "H1" hotel, "K2" retail. */
  buildingClass: string | null;
  floors: number | null;
  /** Placeholder facade colour (muted, varied per building). */
  color: string;
  footprint: readonly FootprintPolygon[];
  /** Refinement notes: signs, spire/setbacks not modelled, sources, etc. */
  notes: readonly string[];
}
