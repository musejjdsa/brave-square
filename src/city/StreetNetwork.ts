import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import {
  AVENUES,
  BROADWAY,
  CORE_ROAD_EXTENT,
  CROSS_STREETS,
  broadwayXAtZ,
} from './grid.ts';
import type { Vec2 } from './grid.ts';

const ASPHALT = new THREE.MeshLambertMaterial({ color: 0x3a3d40 });
const PAVING = new THREE.MeshLambertMaterial({ color: 0xc4c7c0 });
const MARKING = new THREE.MeshBasicMaterial({
  color: 0xf2f2ea,
  transparent: true,
  opacity: 0.75,
});

/** Flat polygon (in grid x/z) as a ground mesh at height y. */
const flatPolygon = (
  points: readonly Vec2[],
  material: THREE.Material,
  y: number,
): THREE.Mesh => {
  const shape = new THREE.Shape(
    points.map((p) => new THREE.Vector2(p.x, -p.z)),
  );
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  return mesh;
};

/**
 * Polygon prism with top at height y and vertical sides down to the
 * roadway datum: plaza surfaces get a real curb face instead of a
 * floating sheet edge (the "tan overhang" seen from the roadway).
 */
const prismPolygon = (
  points: readonly Vec2[],
  material: THREE.Material,
  y: number,
): THREE.Mesh => {
  const shape = new THREE.Shape(
    points.map((pt) => new THREE.Vector2(pt.x, -pt.z)),
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: y,
    bevelEnabled: false,
  });
  geometry.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geometry, material);
};

/** Ribbon of given width along a polyline. */
const ribbon = (
  points: readonly Vec2[],
  width: number,
  material: THREE.Material,
  y: number,
  thickness = 0,
): THREE.Mesh => {
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)]!;
    const next = points[Math.min(points.length - 1, i + 1)]!;
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = (-dz / length) * (width / 2);
    const nz = (dx / length) * (width / 2);
    left.push({ x: points[i]!.x + nx, z: points[i]!.z + nz });
    right.push({ x: points[i]!.x - nx, z: points[i]!.z - nz });
  }
  const polygon = [...left, ...right.reverse()];
  return thickness > 0
    ? prismPolygon(polygon, material, y)
    : flatPolygon(polygon, material, y);
};

const rect = (
  cx: number,
  cz: number,
  width: number,
  depth: number,
  material: THREE.Material,
  y: number,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, y, cz);
  return mesh;
};

/**
 * Ground heights are physical: roadway datum 0 (avenue asphalt 0.02,
 * cross-street asphalt 0.03, Broadway asphalt 0.04, lane dashes 0.05,
 * crosswalks 0.06) and the pedestrian realm at CURB_HEIGHT 0.15
 * (sidewalk slabs in Ground.ts, bowtie/plazas 0.16 just above them).
 * The logarithmic depth buffer keeps these centimetre layers from
 * z-fighting at fly/overview altitude.
 *
 * Roads and pedestrian plazas. Avenues/cross streets are ribbons at their
 * measured centrelines and CSCL roadway widths. Broadway is asphalt south
 * of 42nd and north of 47th; between 42nd–47th it is the pedestrian bowtie
 * (two plaza triangles between Broadway and 7th Ave, meeting at 45th).
 */
export class StreetNetwork extends SceneComponent {
  constructor() {
    super('streets');
    // No roads beyond the closed grid: avenues/cross streets are clipped
    // to CORE_ROAD_EXTENT so edge intersections are T-shaped (L-shaped at
    // the corners), terminating at the gap-filler facades.
    const { northZ, southZ, westX, eastX } = CORE_ROAD_EXTENT;
    const coreAvenues = AVENUES.filter((a) =>
      ['8th', '7th', '6th'].includes(a.label),
    );
    const coreStreets = CROSS_STREETS.filter(
      (s) => s.number >= 41 && s.number <= 48,
    );

    for (const avenue of coreAvenues) {
      const road = rect(
          avenue.x,
          (northZ + southZ) / 2,
          avenue.roadwayWidth,
          southZ - northZ,
          ASPHALT,
          0.02,
        );
      road.name = `road-${avenue.label}-ave`;
      this.group.add(road);
    }
    for (const street of coreStreets) {
      const road = rect(
          (westX + eastX) / 2,
          street.z,
          eastX - westX,
          street.roadwayWidth,
          ASPHALT,
          0.03,
        );
      road.name = `road-w${street.number}th-st`;
      this.group.add(road);
    }

    // Broadway asphalt outside the pedestrian bowtie, clipped at the
    // far curbs of W 41st (south) and W 48th (north). End centres are
    // pulled back so the ribbon's end corners stay inside the T.
    const endPullback = (BROADWAY.roadwayWidth / 2) * 0.24;
    const southPoints: Vec2[] = [
      { x: broadwayXAtZ(southZ - endPullback), z: southZ - endPullback },
      { x: broadwayXAtZ(0), z: 0 },
    ];
    const northPoints: Vec2[] = [
      { x: broadwayXAtZ(-403.4), z: -403.4 },
      { x: broadwayXAtZ(-482.9), z: -482.9 },
      { x: broadwayXAtZ(northZ + endPullback), z: northZ + endPullback },
    ];
    this.group.add(ribbon(southPoints, BROADWAY.roadwayWidth, ASPHALT, 0.04));
    this.group.add(ribbon(northPoints, BROADWAY.roadwayWidth, ASPHALT, 0.04));
    // Continuous asphalt bed under the whole Broadway strip: fills the
    // diagonal cut through cross-street intersections (where the plaza
    // segments stop at the curbs and the block slabs are clipped away),
    // so no bare base-plane patch shows in the roadway. The bowtie
    // plaza surface (0.16) covers it between intersections.
    this.group.add(
      ribbon(
        [
          { x: broadwayXAtZ(southZ - endPullback), z: southZ - endPullback },
          { x: broadwayXAtZ(0), z: 0 },
          { x: broadwayXAtZ(-403.4), z: -403.4 },
          { x: broadwayXAtZ(northZ + endPullback), z: northZ + endPullback },
        ],
        BROADWAY.roadwayWidth,
        ASPHALT,
        0.035,
      ),
    );

    // Raised Broadway walk-area (bowtie), built as ONE continuous
    // polygon per triangle (plaza + Broadway bed together, raised to
    // sidewalk height) and then MASKED by subtracting each cross-
    // street roadway band via Sutherland-Hodgman clipping. The mask
    // cuts are the cross-street curb lines, so each street's sides
    // stay straight and parallel with real curb faces along the cut
    // and no wedge corners in the intersection box.
    const seventhHalfRoad = AVENUES.find((a) => a.label === '7th')!.roadwayWidth / 2;
    const curbZ = (number: number, side: -1 | 1): number => {
      const street = CROSS_STREETS.find((s) => s.number === number)!;
      return street.z + (side * street.roadwayWidth) / 2;
    };
    const halfBroadway = BROADWAY.roadwayWidth / 2;

    /** Clip polygon to z <= maxZ (sign 1) or z >= minZ (sign -1). */
    const clipZ = (polygon: Vec2[], bound: number, sign: 1 | -1): Vec2[] => {
      const out: Vec2[] = [];
      for (let i = 0; i < polygon.length; i++) {
        const current = polygon[i]!;
        const previous = polygon[(i + polygon.length - 1) % polygon.length]!;
        const inCurrent = sign * (bound - current.z) >= 0;
        const inPrevious = sign * (bound - previous.z) >= 0;
        if (inCurrent !== inPrevious) {
          const s = (bound - previous.z) / (current.z - previous.z);
          out.push({
            x: previous.x + (current.x - previous.x) * s,
            z: bound,
          });
        }
        if (inCurrent) out.push(current);
      }
      return out;
    };
    /** Mask out every cross-street band, extruding what remains. */
    const maskedPrisms = (polygon: Vec2[], streets: number[]): void => {
      let pieces = [polygon];
      for (const number of streets) {
        const zSouth = curbZ(number, 1);
        const zNorth = curbZ(number, -1);
        pieces = pieces.flatMap((piece) => [
          clipZ(piece, zSouth, -1),
          clipZ(piece, zNorth, 1),
        ]);
      }
      for (const piece of pieces) {
        if (piece.length >= 3) {
          this.group.add(prismPolygon(piece, PAVING, 0.15));
        }
      }
    };

    // South triangle: 7th Ave east curb to Broadway east curb,
    // 42nd north curb to 45th south curb.
    const southZ0 = curbZ(42, -1);
    const southZ1 = curbZ(45, 1);
    maskedPrisms(
      [
        { x: seventhHalfRoad, z: southZ0 },
        { x: broadwayXAtZ(southZ0) + halfBroadway, z: southZ0 },
        { x: broadwayXAtZ(southZ1) + halfBroadway, z: southZ1 },
        { x: seventhHalfRoad, z: southZ1 },
      ],
      [43, 44],
    );
    // North triangle: Broadway west curb to 7th Ave west curb,
    // 45th north curb to 47th south curb.
    const northZ0 = curbZ(45, -1);
    const northZ1 = curbZ(47, 1);
    maskedPrisms(
      [
        { x: -seventhHalfRoad, z: northZ0 },
        { x: broadwayXAtZ(northZ0) - halfBroadway, z: northZ0 },
        { x: broadwayXAtZ(northZ1) - halfBroadway, z: northZ1 },
        { x: -seventhHalfRoad, z: northZ1 },
      ],
      [46],
    );

    this.#crosswalks();
    this.#laneDashes();
  }

  /** Simple zebra crosswalks at core avenue/street intersections. */
  #crosswalks(): void {
    const transforms: { x: number; z: number; rotation: number }[] = [];
    const coreAvenues = AVENUES.filter((a) => ['8th', '7th', '6th'].includes(a.label));
    const coreStreets = CROSS_STREETS.filter((s) => s.number >= 41 && s.number <= 48);
    for (const avenue of coreAvenues) {
      for (const street of coreStreets) {
        // Crossings over the avenue (north and south legs); no leg
        // beyond the closed grid (south of 41st / north of 48th).
        for (const leg of [-1, 1]) {
          if (street.number === 41 && leg === 1) continue;
          if (street.number === 48 && leg === -1) continue;
          const z = street.z + leg * (street.roadwayWidth / 2 + 2.2);
          const stripes = Math.floor(avenue.roadwayWidth / 2.4);
          for (let i = 0; i < stripes; i++) {
            transforms.push({
              x: avenue.x - avenue.roadwayWidth / 2 + 1.2 + i * 2.4,
              z,
              rotation: 0,
            });
          }
        }
        // Crossings over the cross street (east and west legs); no leg
        // beyond the closed grid (west of 8th / east of 6th).
        for (const leg of [-1, 1]) {
          if (avenue.label === '8th' && leg === -1) continue;
          if (avenue.label === '6th' && leg === 1) continue;
          const x = avenue.x + leg * (avenue.roadwayWidth / 2 + 2.2);
          const stripes = Math.floor(street.roadwayWidth / 2.4);
          for (let i = 0; i < stripes; i++) {
            transforms.push({
              x,
              z: street.z - street.roadwayWidth / 2 + 1.2 + i * 2.4,
              rotation: Math.PI / 2,
            });
          }
        }
      }
    }
    const geometry = new THREE.PlaneGeometry(1.1, 3.2); // crosswalk stripes
    geometry.rotateX(-Math.PI / 2);
    const instanced = new THREE.InstancedMesh(geometry, MARKING, transforms.length);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    transforms.forEach((t, i) => {
      quaternion.setFromAxisAngle(up, t.rotation);
      matrix.compose(
        new THREE.Vector3(t.x, 0.06, t.z),
        quaternion,
        new THREE.Vector3(1, 1, 1),
      );
      instanced.setMatrixAt(i, matrix);
    });
    instanced.name = 'crosswalks';
    this.group.add(instanced);
  }

  /** Centre-line dashes on the avenues. */
  #laneDashes(): void {
    const positions: Vec2[] = [];
    const { northZ, southZ } = CORE_ROAD_EXTENT;
    for (const avenue of AVENUES.filter((a) =>
      ['8th', '7th', '6th'].includes(a.label),
    )) {
      for (let z = northZ + 4; z < southZ; z += 9) {
        // No dashes through cross-street intersections.
        if (
          CROSS_STREETS.some(
            (s) =>
              s.number >= 41 &&
              s.number <= 48 &&
              Math.abs(z - s.z) < s.rowWidth / 2,
          )
        ) {
          continue;
        }
        positions.push({ x: avenue.x, z });
      }
    }
    const geometry = new THREE.PlaneGeometry(0.28, 3);
    geometry.rotateX(-Math.PI / 2);
    const instanced = new THREE.InstancedMesh(geometry, MARKING, positions.length);
    const matrix = new THREE.Matrix4();
    positions.forEach((p, i) => {
      matrix.makeTranslation(p.x, 0.05, p.z);
      instanced.setMatrixAt(i, matrix);
    });
    instanced.name = 'lane-dashes';
    this.group.add(instanced);
  }
}
