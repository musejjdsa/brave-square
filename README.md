# Brave Square

**Play it:** https://musejjdsa.github.io/brave-square/

A first-person Three.js demo for exploring Times Square on foot, built from
real NYC building data. The core is a **closed grid**: 41st St (south) to
48th St (north), 8th Ave (west) to 6th Ave (east), with 7th Ave as the main
road and Broadway cutting diagonally through it, pedestrian bowtie and all.

Every building inside the grid is modelled from its real footprint and roof
height. Accurate buildings continue one block beyond the grid on every side.
Because the grid is closed, the avenues terminate at 41st/48th and the cross
streets terminate at 6th/8th — fictional **gap-filler** buildings seal those
exits so you cannot walk out of the square. There are no roads beyond the
closed grid: edge intersections are T-shaped (L-shaped at the corners), and
the accurate outside-ring buildings sit on plain ground beyond them. Beyond the accurate ring, a
deterministic procedural city fills the horizon and gets less detailed with
distance.

v1 is intentionally basic: each building is a **single extrusion** of its
footprint to roof height, in a muted varied colour. No windows, signs,
billboards, cars or people yet — the building files are structured so each
property can be refined independently later.

## Run it

Requires **Node.js 26+**.

```sh
npm install
npm run dev        # local dev server
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
npm test           # node:test suite (data validity, closure, walkability)
npm run data:buildings   # regenerate building files from NYC Open Data
npm run build:preview    # self-contained single-file preview/brave-square.html
```

## Controls

| Input | Action |
|---|---|
| Click **Play** | Pointer-lock mouse look (drag-look fallback) |
| `W A S D` / arrows | Move (eye height 1.7 m, true scale: 1 unit = 1 m) |
| `Shift` | Run (12 m/s; walking is 5 m/s) |
| `F` | Toggle fly mode (WASD follows look direction, `Space` rise, `C` descend, `Shift` boost). Toggling it off drops you under gravity onto the nearest surface below — street, plaza or building roof — and you can then walk that roof until its edge |
| `V` or `Tab` | Aerial overview (drag to orbit, wheel to zoom, WASD to pan) |
| `` ` `` (backtick) | Toggle debug/development HUD: position (x/y/z), heading/pitch, mode, surface height below, nearest building — with a copy button for reporting issues precisely |
| `M` | Toggle minimap |
| `R` | Reset to spawn (7th Ave at 42nd St, looking north) |
| Touch | Left-thumb joystick, drag right side to look, hold RUN, FLY button toggles fly mode (▲/▼ rise/descend while flying) |

The HUD shows your nearest intersection and the nearest named building
(with its first verified tenant, where recorded).

## How the city is built

```
src/
  main.ts                  entry point
  styles.css               global styles (native CSS nesting)
  app/BraveSquareApp.ts    renderer, lights, fog, game loop, mode switching
  core/
    SceneComponent.ts      abstract base: group + update + dispose
    SeededRandom.ts        deterministic PRNG for the backdrop
    geometry.ts            polygon area/centroid/distance helpers
  city/
    grid.ts                coordinate system + measured street centrelines
    ExtrudedBuilding.ts    one building = footprint extruded to roof height
    GapFillerBuilding.ts   fictional exit-sealing building (extends above)
    BuildingLayer.ts       core / outside / gap-filler layers
    Ground.ts              flat ground, sidewalk plane, block slabs
    StreetNetwork.ts       road ribbons, Broadway, pedestrian plazas, crosswalks
    ProceduralCity.ts      instanced seeded backdrop beyond the ring
    CollisionWorld.ts      spatial hash + axis-separated movement + walls
  buildings/
    types.ts               BuildingRecord — one distinct property
    overrides.ts           HAND-MAINTAINED curated names/tenants (by BIN)
    registry.ts            GENERATED index of all building files
    core/                  GENERATED building files inside the grid
    outside/               GENERATED building files in the one-block ring
    gap-fillers/           GENERATED fictional exit-sealing buildings
  player/                  first-person, overview and touch controllers
  ui/                      <brave-hud> and <brave-minimap> web components
scripts/
  fetch-building-data.ts   regenerates src/buildings/** + docs map/stats
  rename-preview.ts        names the single-file preview build
tests/city.test.ts         data validity, closure and walkability tests
docs/
  footprint-map.svg        top-down verification map (generated)
  verification-data.json   measured counts/heights/extents (generated)
  verification.md          human-readable verification summary
```

Inheritance is deliberately shallow: `SceneComponent` → `ExtrudedBuilding`
→ `GapFillerBuilding`, with layers, ground, streets and the procedural city
as sibling components. To refine one building (setbacks, a spire, sign
planes), subclass `ExtrudedBuilding` or extend it to read refinement data
from that building's record.

### Coordinate system

Local metres, origin at the centre of 7th Ave & W 42nd St, `+x` grid-east,
`+z` grid-south (north is `-z`), `+y` up. The Manhattan grid runs 28.98°
east of true north; avenue/street centreline positions and roadway widths
were measured from NYC Street Centerline data (see the derivation notes in
`src/city/grid.ts`). The core grid is 548.2 m wide (8th–6th) × 567.4 m long
(41st–48th). Broadway crosses 7th Ave at W 45th St at 13.7° to the avenues.

## Building files

Larger or familiar properties get **their own file**
(`src/buildings/core/<name>-bin-<BIN>.ts`). Smaller properties are grouped
by block into one file — but each property is still a standalone,
**split-ready** `BuildingRecord` with its own detailed comment block, and
the file header indexes every property it declares. To split a grouped
file, move a record (with its comment) into its own file unchanged and
export it as `building`; or add the BIN to `overrides.ts` with
`ownFile: true` and regenerate.

Every record's comment declares: building name, address, BIN/BBL, block
location, core vs outside-ring, roof height (m and ft, recorded or
estimated), footprint area, year built, PLUTO building class, verified
tenants/occupants, former tenants (labelled former), notable features for
later refinement, and data sources. Tenant names are only recorded where
verified against a checked source (see `tenantSource` in `overrides.ts`);
otherwise the comment says "Tenants: not recorded in source data."
Gap-filler files state plainly that the building is fictional, which street
exit it seals, and that it has no real tenants.

**Do not hand-edit generated files.** Curated names/tenants/features live
in `src/buildings/overrides.ts` (keyed by BIN) and are merged by the fetch
script, so regeneration never wipes them.

## Data sources and attribution

- **BUILDING footprints** — NYC Open Data dataset
  [`5zhs-2jue`](https://data.cityofnewyork.us/City-Government/BUILDING/5zhs-2jue)
  (Office of Technology and Innovation): footprint MultiPolygon,
  `height_roof` (feet), BIN, BBL, construction year, feature code, name.
  The "Building Footprints (Map)" page (`jh45-qr5r`) is only a map
  visualisation over this same dataset (it has no columns of its own), so
  the fetch script queries the underlying dataset directly via Socrata.
- **PLUTO** — dataset
  [`64uk-42ks`](https://data.cityofnewyork.us/City-Government/Primary-Land-Use-Tax-Lot-Output-PLUTO-/64uk-42ks)
  (Dept. of City Planning): address, building class, floors, year built,
  joined on BBL.
- **Street Centerline (CSCL)** — dataset `inkn-q76z`: centreline positions
  and roadway widths, baked into `src/city/grid.ts` as measured constants.

Contains information from NYC Open Data; attribution to the City of New
York. Building names/tenants in `overrides.ts` were verified against
official building/tenant pages, Wikipedia, and dated trade-press reporting,
accessed 2026-12-15; each entry records its source.

### Looking up one address

Address → BBL via PLUTO (filter by borough — the same address can exist in
Brooklyn), then BBL/BIN → footprint. Verified example, One Times Square:

```
https://data.cityofnewyork.us/resource/64uk-42ks.json
  ?$select=bbl,address,borough&$where=address like '%1475 BROADWAY%' AND borough='MN'
  -> BBL 1009950001
https://data.cityofnewyork.us/resource/5zhs-2jue.json
  ?$select=bin,base_bbl,height_roof,construction_year,the_geom&$where=bin=1022581
  -> BIN 1022581, height_roof 337 ft, 1 polygon, 9 vertices
```

A point lookup also works:
`?$where=intersects(the_geom,'POINT(-73.98652 40.75629)')` → BIN 1022581.

## Build order: most recognizable first

Buildings were built and committed in recognizability order, and
`src/buildings/registry.ts` preserves that sequence: (1) iconic bowtie
landmarks — One Times Square, 3/4/5/7/8 Times Square, 2 Times Square
(Renaissance), 1500/1515/1535/1540/1560/1585 Broadway, the Knickerbocker,
Bank of America Tower, W/Hilton/Row hotels; (2) other large core towers,
theatres and hotels, roughly descending height; (3) remaining grouped core
properties by block; (4) outside-ring buildings, notable/large first
(1441 Broadway, Port Authority Bus Terminal, New York Public Library, …),
then grouped smaller outside properties; (5) fictional gap-fillers and the
procedural backdrop last.

## Accuracy caveats

- **Single extrusion**: setbacks, towers-on-podiums and spires are not
  modelled; a podium+tower building (e.g. 1515 Broadway) reads as one mass
  at full roof height. The per-building notes flag the notable cases.
- **Flat ground**: ground elevation is ignored, per spec.
- **Roof height** is the dataset's `height_roof`; where missing (6
  buildings) it is estimated from PLUTO floors × 3.2 m or a 12 m default
  and flagged `heightSource: 'estimated'`.
- **Classification** is by footprint centroid against avenue/street
  centrelines; footprints are never clipped, so a building straddling a
  boundary line is wholly in one zone.
- **Gap-fillers are fictional** (slate-coloured, clearly documented) and
  the **procedural backdrop is invented**; everything inside the ring is
  real footprint data. One exit (W 41st St west of 8th Ave) needs no
  filler: the Port Authority Bus Terminal footprint already spans it.
- Dataset building names are not actively maintained and can be stale
  (e.g. renamed theatres); curated overrides correct the known cases.
- No shadows in v1; lighting is hemisphere + directional with fog.

## Verification

See [`docs/verification.md`](docs/verification.md) and the generated
[`docs/footprint-map.svg`](docs/footprint-map.svg) /
[`docs/verification-data.json`](docs/verification-data.json). Headline
numbers (2026-12-15 data): 163 core buildings, 514 outside-ring buildings,
23 gap-fillers, 193 building files (155 own-file + 38 grouped).
