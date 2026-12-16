// Split from grouped core file 2026-12-16 for refinement
// (docs/building-refinement.md). Curated identity: overrides.ts.

import type { BuildingRecord } from '../types.ts';

/**
 * NYPD Times Square Substation — 1479 Broadway
 *
 * Zone: core grid (41st–48th St, 8th–6th Ave)
 * Location: W 42nd–43rd St, 7th–6th Ave, Broadway frontage; plaza
 *   north of One Times Square, south of W 43rd St
 * BIN: 1088995   BBL: 1009959999
 * Roof height: 3.35 m (11 ft, recorded)
 * Footprint area: 127.67 m²   Floors: 1
 * Year built: 1957 (Times Square Information Center; NYC dataset
 *   construction_year 1908 appears to be the lot's, not the kiosk's)
 * Tenants/occupants (verified): New York City Police Department
 *   (Times Square Substation, since 1993; renovated 2018)
 * Former tenants: Times Square Information Center (1957–1993)
 *
 * Notes:
 *   - Single-storey glass-and-steel substation, ~1,200 sq ft.
 *   - Edward Meshekoff mosaic map murals (1957) on east/west sides.
 *   - "NEW YORK POLICE DEPT" channel letters north/east, NYPD blade
 *     signs at NE/NW corners, blue canopy fascia.
 *   - Identity source: NYC/NYPD 2018 reopening release; address
 *     listings. Accessed 2026-12-16.
 *
 * Sources: NYC Open Data BUILDING (5zhs-2jue) footprint + height_roof.
 * Accessed 2026-12-15 (footprint), 2026-12-16 (identity).
 */
export const building: BuildingRecord = {
  id: "bin-1088995",
  zone: "core",
  source: "nyc-open-data",
  name: "NYPD Times Square Substation",
  address: "1479 Broadway",
  bin: "1088995",
  bbl: "1009959999",
  tenants: ["New York City Police Department (Times Square Substation)"],
  formerTenants: ["Times Square Information Center (1957-1993)"],
  block: "W 42nd–43rd St, 7th–6th Ave, Broadway frontage",
  heightM: 3.35,
  heightFt: 11,
  heightSource: "recorded",
  footprintAreaM2: 127.67,
  yearBuilt: 1957,
  buildingClass: null,
  floors: 1,
  color: "#7a8894",
  footprint: [
    { outer: [[21.08, -74.81], [20.95, -61.8], [17.47, -61.83], [15.35, -61.82], [12.08, -61.85], [12.22, -76.26], [20.89, -76.17], [21.09, -76.17]], holes: [] },
  ],
  notes: ["Single-storey NYPD substation in the plaza north of One Times Square.", "Meshekoff mosaic maps (1957) east/west; renovated 2018."],
};
