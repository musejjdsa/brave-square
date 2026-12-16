# Building refinement standard

How to take one building from its v1 form — a single extrusion of the
NYC Open Data footprint to roof height — to a detailed, realistic
model. One building at a time. **Priority: 7th Avenue frontages first and
foremost, most recognizable first** — the spawn view and the main
walk. Indicative queue: One Times Square; 1500 Broadway; Marriott
Marquis; 1515 Broadway (One Astor Plaza); 7 Times Square; 3 Times
Square; 5 Times Square; Renaissance New York Times Square; W New
York – Times Square; 1540 Broadway; 1560 Broadway; 1585 Broadway;
1605 Broadway (Hyatt Regency); Paramount Building / Hard Rock Cafe;
then remaining 7th Ave frontages south→north, then Broadway, then
cross streets, then 6th/8th Aves, then outside ring. Gap-fillers
last (fictional: massing/colour only, no invented identity). Everything
named, labels concise, auto-push when done.

## 1. Research first

- Read the building's record and comment block (`src/buildings/…`):
  name, address, BIN/BBL, height (recorded vs estimated), floors,
  year, class, verified tenants/former tenants, refinement notes.
- Gather references before modelling: street-level photos from each
  frontage (the view a player actually sees), aerial/roof views,
  elevation drawings if published, and dated sources for signage and
  tenants. Record sources + access dates in the record's notes.
- Note what makes it recognizable from 50 m, 20 m, and 5 m. Spend
  detail in that order: silhouette first, facade rhythm second,
  ground-floor detail third, ornament last.
- Never invent tenants, signage text, or dates. Unverified = omit or
  label former/unrecorded, as with the v1 records.

## 2. Massing (silhouette)

- Replace the single extrusion with stacked tiers matching reality:
  podium/base, shaft, setbacks, crown, parapet, spire/mast/antenna,
  rooftop bulkheads and mechanical boxes.
- Tier footprints derive from the real footprint (insets/offsets of
  its polygon), so the building still sits exactly on its lot and
  street walls stay put. Keep total height = recorded roof height;
  spires/masts above roof are additive and noted as such.
- Respect the closed grid: no part may overhang a roadway/sidewalk
  unless the real building does (canopies, marquees — see §5), and
  nothing may seal or block a street exit differently than today.
- Collision stays footprint-based unless the refinement changes the
  walkable outline; if it does, update collision and say so. Roof
  height for fly/drop landing = highest walkable tier.

## 3. Facade

- Establish the bay rhythm: window width, pier width, floor-to-floor
  height (derive from height ÷ floors; sanity-check 3–4.5 m typical,
  taller for lobby/theatre/hotel ballroom floors).
- Windows as instanced or merged geometry, or a generated texture —
  whichever is cheaper for the count; never one mesh per window.
  Recess or frame them enough to read at street level; vary lit/dark
  sparingly and deterministically (seeded, not random per load).
- Materials: real facade colour/material (brick, limestone, glass
  curtain wall, terracotta), roof darker than walls, metal/glass
  accents where real. Flat colours with Lambert shading are the house
  style; no photographic textures unless they earn it.
- Cornices, string courses, and parapet caps where they define the
  silhouette; skip ornament invisible from the street.

## 4. Signage and identity

- Times Square identity is signage: billboards, LED screens, theatre
  marquees, blade signs, tenant logos. Model the sign *structure*
  (cabinet, frame, support) and a flat emissive-looking face.
- Text only when verified and current (or labelled former). Prefer
  the building/tenant name in a clean typeface over fake ad copy.
  No real ad creative, no invented slogans.
- Screens: static colour/gradient faces in v1 style; animation only
  if cheap and toggleable, never at the cost of frame rate.

## 5. Ground floor (player eye level)

- Entrances where they really are: recessed doors, lobby glazing,
  hotel porte-cochère, theatre box office/marquee, retail storefronts
  with mullion rhythm.
- Canopies/awnings/marquees at real heights (~3–5 m), named, and
  checked against sidewalk clear width (audit minimums still hold:
  ≥3.5 m avenues, ≥2.4 m cross streets).
- Steps/ramps only if real; curb stepping is location-based and
  unchanged.

## 6. Roof

- Parapet, bulkheads, water towers, mechanical units, setback
  terraces — visible in fly/overview, so silhouette matters, detail
  doesn't. Keep the roof walkable surface = top tier.

## 7. Implementation shape

- One refined building = one component subclassing/extending
  `ExtrudedBuilding` (or a data-driven tier list consumed by it),
  in its own file next to its record; grouped records split out
  first. The record stays the source of truth for identity/metadata.
- Every mesh named: `<id>`, `<id>-podium`, `<id>-shaft`,
  `<id>-crown`, `<id>-sign-<slug>`, `<id>-marquee`, etc. Concise.
- Shared materials via the existing cache; merge/instance repeated
  geometry. Budget: a landmark may cost hundreds of draw calls only
  if merged down; ordinary buildings should stay in single digits.
  Whole scene must hold 60 fps on a mid phone.
- Deterministic: seeded variation only; same build = same city.
- Exports keep working: scene JSON, per-building JSON, and GLB all
  include the refinement with names intact, 0 unnamed objects.

## 8. Verification (before calling it done)

- Typecheck + tests green (Node 26); add/extend a test if collision,
  heights, or sidewalk clearance changed.
- Hard-refresh build; screenshots at street level from each frontage
  and one aerial, compared against reference photos. New filename
  per revised shot (client caching).
- Check: silhouette vs photos, sign text verified, no z-fighting
  (coplanar faces offset ≥2 mm), no sidewalk encroachment, layer
  toggles (1–4) still hide/show it with its zone, debug HUD nearest
  building still correct, fly/drop landing on roof still works.
- Update the record's notes: what was modelled, sources, what remains
  simplified. Then auto-push with a narrow commit and verify the
  Pages deploy + live demo before reporting.

## Field notes

- **Detail means replace, not decorate** (Sampson, 2026-12-15): a
  refined building replaces its single extrusion with a substantially
  more complicated model — distinct sections, overhangs, spires,
  windows — aiming as close to 1:1 with the real building as
  possible. Research imagery from various angles and spend real
  modelling time; a few panels on the old extrusion is not a
  refinement. Target at least ~20x the detail of a first pass:
  instanced window units with frames floor-by-floor, floor bands,
  sign trusses, railings/posts, doors, piers, roof equipment,
  mast lattice — real geometry, instanced where repeated.
  Do not commit a refinement until Sampson says so.

- **One Times Square (first refinement):** sign panels are boxes
  fitted between footprint edge endpoints, offset along the outward
  normal (sign checked against the footprint centroid) — reusable
  for any facade-mounted sign/marquee. Canvas textures must be
  guarded (`typeof document === 'undefined'`) because the export
  script runs in Node; fall back to a flat colour there. Per-building
  exports must go through the same `createBuilding` factory as the
  scene, or refined buildings export as plain extrusions.

## Learnings from a stylized reference model (2026-12-15)
- Massing from researched facts, not footprint scaling: split the
  building into its real sections (e.g. full-height tower vs lower
  terrace section, cantilevered deck on a truss) before detailing.
- Screen/sign inventory with real published sizes and positions
  beats invented tiers and raw instance counts.
- Materials over flat colour: MeshStandardMaterial roughness/
  metalness, dark reflective curtain glass (canvas texture +
  emissive map), warm lobby glow, transparent glass railings and
  elevator shafts (depthWrite false).
- Canvas-drawn screen art: composed graphics and real signage text
  on screens/tickers/numerals; never render a demo name unless it
  is really on the building.
- Facade-local coordinates for placement (outward/lateral/height
  per face), instanced boxes/struts per material, offset footprints,
  slabs with holes.
- Review: orbit + flat elevations + isometric; ground floor up,
  one side at a time at sidewalk height, then each higher band.
- Header prompt in each refined file: look up reference images,
  model as in real life, edit only this file, keep location anchors.
- Building updates: show Sampson first, do not commit until he says.

## Paramount learnings (2026-12-15)
- Research the designation report: two sections (tower + lower rear
  theatre wing), five-story limestone base, paired tower windows,
  six setbacks two stories apart above the 18th, obelisk finials,
  clocks ~25 ft with twelve star discs, globe 19 ft / 90 panes.
- Bay module system: corner pier / opening / wide pier constants,
  story height, tier table with insets — derive everything from it.
- Canvas texture library per material: brick, limestone, rustication,
  sash windows (lit/unlit), tripartite base bays, spandrels, shop
  glass, ornament, clock field, globe, script sign, tenant signs.
- Tenant-by-tenant storefronts from dated street photos; real signs.
- Batched instancing + facade-local mount/plane/wallPlane helpers.
- Each building enhancement is a long-running task: normally
  10-20 real-world minutes, depending on size and complexity of reference review, modelling, and
  screenshot iteration. A quick pass is not acceptable.
- Always include a refinement step (or two) after finishing an
  extended building effort: list honest gaps vs reference photos,
  then address them in a follow-up pass before calling it done.
- Orthographic review rule (all designing/modeling/refining, any
  item, not just buildings): generate orthographic views from at
  least 4 angles, preferably 8 (45 degrees apart), plus a top-down
  view. Base design/model/refinement decisions on those views and
  ensure the model is consistent with expectations across all views.
- For buildings, overlay a measurement grid on orthographic views
  to judge relative sizes/dimensions; grid cells must be a
  consistent size (e.g. 1 m or 2 m, labelled).
- For all major buildings, save the orthographic views together in
  a single graphic (sheet), with the building name and address
  printed at the top of the sheet.
- Issue-by-issue refinement: tackle each issue in isolation,
  generate a new orthographic view set after each issue to inspect,
  cycle through all issues repeating until satisfied.
- Anytime a building changes, generate a new orthographic view
  poster (single sheet, name/address at top, consistent grid) and
  commit it alongside the building file changes.
- Refinement rounds: if after a round more refinements are needed,
  perform another round, up to 3 rounds total. Aim: as accurate as
  reasonably possible for a Three.js demo.
- Close-up inspection (official procedure): in addition to the 9
  whole-building orthographic views, take close-up images of
  corners and detailed areas. Specifically look for: surfaces
  competing for z-index rendering (flicker/z-fighting), objects
  extending undesirably through other objects, and occluded signs,
  letters, or other key elements.
- Unique/complex portions: when a building has distinctly unique
  or complex portions or pieces, take close-up images of those
  from different directions and angles, key item centre-frame
  (e.g. One Times Square's New Year's Eve ball), and integrate
  them into designing, modeling, and refining.
- Distinct pieces as groups/objects: create distinct pieces of a
  building as their own objects/groups (e.g. an observation tower
  on One Times Square as its own group of objects/polygons/meshes).
  This enables fine-tuning that piece's positioning and rendering
  it alone for orthographic designing/modeling/refining. Any
  distinct part that benefits from being an isolated region/chunk
  can and probably should be set up this way, handled and refined
  individually.
- Distinct-group sheet: render each distinct named group/object
  alone, at a 3/4 angle showing most of the object, framed as
  close as possible (minimal wasted space), labeled, combined
  into one final image showing all distinct objects.
- Refine named groups while occasionally viewing them in
  isolation, tightly framed; make sure everything is aligned
  with the building itself properly.
- Record remaining gaps in the building file as a grep-able
  comment (REFINEMENT-GAPS) so later refinements are easy to find.
- Posters/sheets can and probably should be committed together
  with the changes to the building .ts file itself (same commit),
  rather than as separate commits.
- Cross-section review (2026-12-16): `?building=<id>&section=1`
  cuts east-west through the building centre with a clipping
  plane (near/north half removed, orthographic camera north
  looking south, grid-east screen-left, matching published
  section drawings) over a named 10 m grid with cut outline and
  ground line. `section=ns` cuts north-south (west half removed,
  camera west looking east); `&cut=<metres>` offsets the plane
  from the centre (+z ew, +x ns). Use it to compare atrium /
  setback-volume depths and levels against reference sections
  side-by-side; reference images and any comparison containing
  them are local-only, never committed.
- Wireframe review: add `&wire=1` to an isolation view (ortho,
  group, or section) to replace mesh materials with dark
  wireframe and inspect actual geometry/mesh density, e.g.
  `?building=<id>&ortho=1&view=90&wire=1` is the wireframe
  east (front) elevation. Note texture-drawn detail (window
  bands, screens) has no geometry, so it will not appear as
  mesh lines — that absence is itself the finding.
