import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ALL_BUILDINGS,
  CORE_BUILDINGS,
  GAP_FILLER_BUILDINGS,
  OUTSIDE_BUILDINGS,
} from '../src/buildings/registry.ts';
import { CollisionWorld } from '../src/city/CollisionWorld.ts';
import {
  AVENUES,
  BROADWAY,
  CORE_BOUNDS,
  CROSS_STREETS,
  SPAWN,
  broadwayXAtZ,
} from '../src/city/grid.ts';
import {
  footprintArea,
  footprintBBox,
  footprintCentroid,
  pointInFootprint,
} from '../src/core/geometry.ts';

const byBin = (bin: string) => ALL_BUILDINGS.find((r) => r.bin === bin);

test('registry counts are in the expected range', () => {
  assert.ok(CORE_BUILDINGS.length >= 150, `core ${CORE_BUILDINGS.length}`);
  assert.ok(OUTSIDE_BUILDINGS.length >= 450, `outside ${OUTSIDE_BUILDINGS.length}`);
  assert.equal(GAP_FILLER_BUILDINGS.length, 16); // 7 removed at Sampson direction 2026-12-15
  assert.equal(
    ALL_BUILDINGS.length,
    CORE_BUILDINGS.length + OUTSIDE_BUILDINGS.length + GAP_FILLER_BUILDINGS.length,
  );
});

test('every record is valid: footprint, height, identity, documentation fields', () => {
  const ids = new Set<string>();
  for (const record of ALL_BUILDINGS) {
    assert.ok(!ids.has(record.id), `duplicate id ${record.id}`);
    ids.add(record.id);
    assert.ok(record.heightM > 0, `${record.id} height`);
    assert.ok(record.footprint.length >= 1, `${record.id} footprint parts`);
    const recomputed = footprintArea(record.footprint);
    assert.ok(recomputed > 0, `${record.id} area`);
    assert.ok(
      Math.abs(recomputed - record.footprintAreaM2) < Math.max(2, recomputed * 0.02),
      `${record.id} area ${recomputed} vs declared ${record.footprintAreaM2}`,
    );
    for (const polygon of record.footprint) {
      assert.ok(polygon.outer.length >= 3, `${record.id} ring size`);
      for (const [x, z] of polygon.outer) {
        assert.ok(Number.isFinite(x) && Number.isFinite(z), `${record.id} finite`);
      }
    }
    assert.ok(Array.isArray(record.tenants));
    assert.ok(Array.isArray(record.formerTenants));
    assert.ok(record.notes.length >= 1, `${record.id} notes`);
    assert.ok(record.block.length > 0, `${record.id} block`);
    if (record.source === 'nyc-open-data') {
      assert.ok(record.bin, `${record.id} BIN`);
      assert.ok(record.address.length > 0, `${record.id} address`);
    }
  }
});

test('core centroids lie inside the core bounds and off avenue centrelines', () => {
  for (const record of CORE_BUILDINGS) {
    const centroid = footprintCentroid(record.footprint);
    assert.ok(centroid.x >= CORE_BOUNDS.west && centroid.x <= CORE_BOUNDS.east);
    assert.ok(centroid.z >= CORE_BOUNDS.north && centroid.z <= CORE_BOUNDS.south);
    for (const avenue of AVENUES.filter((a) =>
      ['8th', '7th', '6th'].includes(a.label),
    )) {
      // Small plaza structures (e.g. BIN 1090889 between 43rd-44th) really
      // do sit in the Broadway/7th Ave bowtie; large buildings must not.
      if (record.footprintAreaM2 > 200) {
        assert.ok(
          Math.abs(centroid.x - avenue.x) > avenue.rowWidth / 2 - 2,
          `${record.id} centroid sits in ${avenue.label} Ave corridor`,
        );
      }
    }
  }
});

test('grid dimensions and Broadway diagonal', () => {
  assert.ok(Math.abs(CORE_BOUNDS.east - CORE_BOUNDS.west - 548.2) < 1);
  assert.ok(Math.abs(CORE_BOUNDS.south - CORE_BOUNDS.north - 567.4) < 1);
  // Broadway is east of 7th Ave at 44th, crosses it near 45th, west by 46th.
  assert.ok(broadwayXAtZ(-164.9) > 10);
  assert.ok(Math.abs(broadwayXAtZ(-244.6)) < 6);
  assert.ok(broadwayXAtZ(-324.5) < -15);
});

test('landmark roof heights are sane', () => {
  const oneTimesSquare = byBin('1022581'); // 1475 Broadway
  assert.ok(oneTimesSquare && oneTimesSquare.heightM > 90 && oneTimesSquare.heightM < 120);
  const fourTimesSquare = byBin('1085682'); // 1472 Broadway
  assert.ok(fourTimesSquare && fourTimesSquare.heightM > 200);
  const morganStanley = byBin('1076193'); // 1585 Broadway
  assert.ok(morganStanley && morganStanley.heightM > 185 && morganStanley.heightM < 220);
  const marriott = byBin('1024727'); // 1535 Broadway
  assert.ok(marriott && marriott.heightM > 160 && marriott.heightM < 190);
});

test('every street exit is sealed by a gap-filler or a real building', () => {
  const fillerIds = new Set(GAP_FILLER_BUILDINGS.map((r) => r.id));
  const expected: string[] = [];
  for (const label of ['8th', '7th', '6th']) {
    expected.push(`gap-${label}-ave-north-of-48th`, `gap-${label}-ave-south-of-41st`);
  }
  for (let n = 41; n <= 48; n++) {
    const suffix = n === 41 ? 'st' : n === 42 ? 'nd' : n === 43 ? 'rd' : 'th';
    expected.push(`gap-w${n}${suffix}-west-of-8th`, `gap-w${n}${suffix}-east-of-6th`);
  }
  expected.push('gap-broadway-north-of-48th', 'gap-broadway-south-of-41st');
  assert.equal(expected.length, 24);
  for (const id of expected) {
    if (id === 'gap-w41st-west-of-8th') {
      // The Port Authority Bus Terminal footprint already spans this
      // corridor, so no fictional filler is placed there.
      const pabt = byBin('1083268');
      assert.ok(pabt, 'Port Authority footprint present');
      assert.ok(
        pointInFootprint(-301, 84.5, pabt.footprint),
        'PABT footprint seals W 41st west of 8th Ave',
      );
      assert.ok(!fillerIds.has(id));
    } else if (
      [
        'gap-w48th-west-of-8th',
        'gap-8th-ave-north-of-48th',
        'gap-6th-ave-north-of-48th',
        'gap-w48th-east-of-6th',
        'gap-w41st-east-of-6th',
        'gap-6th-ave-south-of-41st',
        'gap-8th-ave-south-of-41st',
      ].includes(id)
    ) {
      // Removed at Sampson's direction 2026-12-15: these exits are
      // open visually to the outside ring; boundary walls still seal
      // movement out of the closed grid.
      assert.ok(!fillerIds.has(id), `removed filler ${id} still present`);
    } else {
      assert.ok(fillerIds.has(id), `missing filler ${id}`);
    }
  }
  for (const filler of GAP_FILLER_BUILDINGS) {
    assert.equal(filler.source, 'fictional-gap-filler');
    assert.equal(filler.tenants.length, 0);
    assert.ok(filler.notes.some((note) => note.includes('FICTIONAL')));
  }
});

test('spawn is clear and 7th Ave is walkable north to the 48th St wall', () => {
  const collision = new CollisionWorld(ALL_BUILDINGS);
  assert.ok(!collision.collides(SPAWN.x, SPAWN.z, 0.35), 'spawn inside a building');
  let { x, z } = { x: SPAWN.x, z: SPAWN.z };
  for (let i = 0; i < 4000 && z > collision.bounds.minZ + 1; i++) {
    const next = collision.move(x, z, 0, -0.25, 0.35);
    if (next.z === z) break;
    x = next.x;
    z = next.z;
  }
  assert.ok(z < -450, `walked north only to z=${z}`);
  // Boundary walls stop the player at the outer building lines.
  assert.ok(collision.collides(collision.bounds.minX - 1, -200, 0.35));
  assert.ok(collision.collides(collision.bounds.maxX + 1, -200, 0.35));
  assert.ok(collision.collides(0, collision.bounds.maxZ + 1, 0.35));
});

test('building files carry detailed documentation and split-ready grouping', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dirs = ['core', 'outside', 'gap-fillers'];
  let ownFiles = 0;
  let groupedFiles = 0;
  for (const dir of dirs) {
    for (const file of readdirSync(join(root, 'src', 'buildings', dir))) {
      const text = readFileSync(join(root, 'src', 'buildings', dir, file), 'utf8');
      assert.ok(text.includes('Tenants'), `${dir}/${file} tenant documentation`);
      assert.ok(text.includes('Roof height:'), `${dir}/${file} height documentation`);
      if (text.includes('export const buildings')) {
        groupedFiles++;
        assert.ok(
          text.includes('distinct properties'),
          `${dir}/${file} grouped header index`,
        );
        const indexCount = Number(
          text.match(/declares (\d+) distinct properties/)?.[1] ?? 0,
        );
        const tenantBlocks = text.match(/Tenants/g)?.length ?? 0;
        assert.ok(
          tenantBlocks >= indexCount,
          `${dir}/${file}: ${tenantBlocks} record comments for ${indexCount} properties`,
        );
      } else {
        ownFiles++;
        assert.ok(text.includes('export const building'), `${dir}/${file} own export`);
      }
    }
  }
  assert.ok(ownFiles > 100, `own files ${ownFiles}`);
  assert.ok(groupedFiles > 20, `grouped files ${groupedFiles}`);
});

test('sidewalks stay clear and no real building sits in a roadway', () => {
  // Sidewalk = band between curb (roadway edge) and building line (ROW
  // edge). Nominal widths: avenues 4.57-6.10 m, cross streets 4.11 m
  // (42nd 6.10 m), Broadway 3.04 m. Real facades occasionally sit a few
  // decimetres over the nominal building line, so assert a comfortable
  // clear width from the curb rather than zero intrusion.
  const boxed = ALL_BUILDINGS.map((record) => ({
    record,
    box: footprintBBox(record.footprint),
  }));
  const insideBuilding = (x: number, z: number): boolean =>
    boxed.some(
      ({ record, box }) =>
        x >= box.minX &&
        x <= box.maxX &&
        z >= box.minZ &&
        z <= box.maxZ &&
        pointInFootprint(x, z, record.footprint),
    );
  const clearFromCurb = (
    curb: { x: number; z: number },
    dir: { x: number; z: number },
  ): number => {
    for (let d = 0.25; d < 12; d += 0.25) {
      if (insideBuilding(curb.x + dir.x * d, curb.z + dir.z * d)) {
        return d - 0.25;
      }
    }
    return 12;
  };
  const inCrossRow = (z: number): boolean =>
    CROSS_STREETS.some((s) => Math.abs(z - s.z) < s.rowWidth / 2);
  const inAvenueRow = (x: number): boolean =>
    AVENUES.some((a) => Math.abs(x - a.x) < a.rowWidth / 2);

  // Avenues (8th/7th/6th), 41st-48th, excluding intersections and the
  // Broadway bowtie plaza frontages of 7th Ave.
  for (const avenue of AVENUES.filter((a) =>
    ['8th', '7th', '6th'].includes(a.label),
  )) {
    for (const side of [-1, 1]) {
      for (let z = CORE_BOUNDS.north; z <= CORE_BOUNDS.south; z += 2) {
        if (inCrossRow(z)) continue;
        if (avenue.label === '7th' && side === 1 && z < 0 && z > -244.6) {
          continue;
        }
        if (avenue.label === '7th' && side === -1 && z < -244.6 && z > -403.4) {
          continue;
        }
        const clear = clearFromCurb(
          { x: avenue.x + (side * avenue.roadwayWidth) / 2, z },
          { x: side, z: 0 },
        );
        assert.ok(
          clear >= 3.5,
          `${avenue.name} ${side < 0 ? 'west' : 'east'} sidewalk clear ` +
            `${clear.toFixed(2)} m at z=${z.toFixed(0)}`,
        );
      }
    }
    // No real building in the roadway itself (gap-fillers seal the ends).
    for (let z = CORE_BOUNDS.north; z <= CORE_BOUNDS.south; z += 2) {
      for (
        let x = avenue.x - avenue.roadwayWidth / 2 + 0.5;
        x < avenue.x + avenue.roadwayWidth / 2;
        x += 1
      ) {
        const hit = boxed.find(
          ({ record, box }) =>
            record.zone !== 'gap-filler' &&
            x >= box.minX &&
            x <= box.maxX &&
            z >= box.minZ &&
            z <= box.maxZ &&
            pointInFootprint(x, z, record.footprint),
        );
        assert.ok(!hit, `${hit?.record.id} in ${avenue.name} roadway`);
      }
    }
  }

  // Cross streets 41st-48th, 8th-6th, excluding intersections/Broadway.
  for (const street of CROSS_STREETS.filter(
    (s) => s.number >= 41 && s.number <= 48,
  )) {
    for (const side of [-1, 1]) {
      for (let x = CORE_BOUNDS.west; x <= CORE_BOUNDS.east; x += 2) {
        if (inAvenueRow(x)) continue;
        if (Math.abs(x - broadwayXAtZ(street.z)) < BROADWAY.rowWidth / 2) {
          continue;
        }
        const clear = clearFromCurb(
          { x, z: street.z + (side * street.roadwayWidth) / 2 },
          { x: 0, z: side },
        );
        assert.ok(
          clear >= 2.4,
          `${street.name} ${side < 0 ? 'north' : 'south'} sidewalk clear ` +
            `${clear.toFixed(2)} m at x=${x.toFixed(0)}`,
        );
      }
    }
  }
});

test('fly mode: surface heights, roof collision and gravity landing', async () => {
  const { fallStep } = await import(
    '../src/player/FirstPersonController.ts'
  );
  const collision = new CollisionWorld(ALL_BUILDINGS);
  // Street level at spawn; One Times Square roof at its centroid.
  assert.equal(collision.surfaceHeightAt(SPAWN.x, SPAWN.z), 0);
  const oneTimesSquare = byBin('1022581')!;
  const centroid = footprintCentroid(oneTimesSquare.footprint);
  assert.equal(
    collision.surfaceHeightAt(centroid.x, centroid.z),
    oneTimesSquare.heightM,
  );
  // At street level the building blocks; standing on its roof it does not,
  // but a taller neighbour still would (checked via feetY just below roof).
  assert.ok(collision.collides(centroid.x, centroid.z, 0.35, 0));
  assert.ok(
    !collision.collides(centroid.x, centroid.z, 0.35, oneTimesSquare.heightM),
  );
  assert.ok(
    collision.collides(
      centroid.x,
      centroid.z,
      0.35,
      oneTimesSquare.heightM - 5,
    ),
  );
  // Gravity: falls, accelerates, lands exactly on the surface.
  let y = 150;
  let vy = 0;
  let landed = false;
  for (let i = 0; i < 600 && !landed; i++) {
    const next = fallStep(y, vy, oneTimesSquare.heightM, 1 / 60);
    y = next.y;
    vy = next.vy;
    landed = next.landed;
  }
  assert.ok(landed);
  assert.equal(y, oneTimesSquare.heightM);
  assert.equal(vy, 0);
  // Already at/below surface: snaps to it (roof walking, step-ups).
  assert.deepEqual(fallStep(10, -20, 12, 1 / 60), {
    y: 12,
    vy: 0,
    landed: true,
  });
});

test('location label names the bounding cross streets', async () => {
  const { locationLabel } = await import('../src/city/grid.ts');
  // Reported from the debug HUD at x=-17.54, z=-386.75 (7th Ave, 46th-47th).
  assert.equal(locationLabel(-17.54, -386.75), '7th Ave , W 47th St–46th St');
  assert.equal(locationLabel(-4, 14), '7th Ave & W 42nd St');
});

test('roads stop at the closed grid (T-shaped edge intersections)', async () => {
  const { CORE_ROAD_EXTENT, AVENUES, CROSS_STREETS } = await import(
    '../src/city/grid.ts'
  );
  const eighth = AVENUES.find((a) => a.label === '8th')!;
  const sixth = AVENUES.find((a) => a.label === '6th')!;
  const st41 = CROSS_STREETS.find((s) => s.number === 41)!;
  const st48 = CROSS_STREETS.find((s) => s.number === 48)!;
  // Avenue roadways end at the far curbs of 41st/48th; cross-street
  // roadways end at the far curbs of 8th/6th. Nothing beyond.
  assert.ok(Math.abs(CORE_ROAD_EXTENT.southZ - (st41.z + st41.roadwayWidth / 2)) < 1e-9);
  assert.ok(Math.abs(CORE_ROAD_EXTENT.northZ - (st48.z - st48.roadwayWidth / 2)) < 1e-9);
  assert.ok(Math.abs(CORE_ROAD_EXTENT.westX - (eighth.x - eighth.roadwayWidth / 2)) < 1e-9);
  assert.ok(Math.abs(CORE_ROAD_EXTENT.eastX - (sixth.x + sixth.roadwayWidth / 2)) < 1e-9);
});

test('curb stepping is location-based: roadway 0, sidewalk/plaza 0.15', async () => {
  const { pedestrianSurfaceHeight, CURB_HEIGHT } = await import(
    '../src/city/grid.ts'
  );
  assert.equal(CURB_HEIGHT, 0.15);
  assert.equal(pedestrianSurfaceHeight(-4, 14), 0); // 7th Ave roadway (spawn)
  assert.equal(pedestrianSurfaceHeight(0, -85.5), 0); // 7th & 43rd intersection
  assert.equal(pedestrianSurfaceHeight(-13, -40), CURB_HEIGHT); // 7th Ave west sidewalk
  assert.equal(pedestrianSurfaceHeight(40, -200), CURB_HEIGHT); // bowtie plaza
  assert.equal(pedestrianSurfaceHeight(70, 60), 0); // Broadway roadway south of bowtie
  assert.equal(pedestrianSurfaceHeight(-320, -164.9), CURB_HEIGHT); // west of 8th: no road
  assert.equal(pedestrianSurfaceHeight(0, 120), CURB_HEIGHT); // south of 41st: no road
  const collision = new CollisionWorld(ALL_BUILDINGS);
  assert.equal(collision.surfaceHeightAt(-13, -40), CURB_HEIGHT);
  assert.equal(collision.surfaceHeightAt(SPAWN.x, SPAWN.z), 0);
});

test('Broadway walk-area through the bowtie is raised to sidewalk height', async () => {
  const { pedestrianSurfaceHeight, broadwayXAtZ, CURB_HEIGHT } = await import(
    '../src/city/grid.ts'
  );
  assert.equal(pedestrianSurfaceHeight(broadwayXAtZ(-120), -120), CURB_HEIGHT);
  assert.equal(pedestrianSurfaceHeight(broadwayXAtZ(-350), -350), CURB_HEIGHT);
  // Plaza triangle west of Broadway (42nd-45th) stays raised.
  assert.equal(pedestrianSurfaceHeight(15, -120), CURB_HEIGHT);
});
