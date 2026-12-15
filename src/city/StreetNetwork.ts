import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import {
  AVENUES,
  BROADWAY,
  BROADWAY_CENTRELINE,
  CORE_ROAD_EXTENT,
  CROSS_STREETS,
  broadwayXAtZ,
} from './grid.ts';
import type { Vec2 } from './grid.ts';

const ASPHALT = new THREE.MeshLambertMaterial({ color: 0x3a3d40 });
const PLAZA = new THREE.MeshLambertMaterial({ color: 0xc9b8a3 });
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

/** Ribbon of given width along a polyline. */
const ribbon = (
  points: readonly Vec2[],
  width: number,
  material: THREE.Material,
  y: number,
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
  return flatPolygon([...left, ...right.reverse()], material, y);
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
 * Ground layer heights (metres) are spaced 0.03+ apart — sidewalk plane 0,
 * block slabs 0.03, avenue asphalt 0.06, cross-street asphalt 0.09,
 * Broadway asphalt 0.12, bowtie ribbon 0.15, plazas 0.18, lane dashes
 * 0.21, crosswalks 0.24 — so overlapping flat surfaces do not z-fight
 * when viewed from fly/overview altitude.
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
      this.group.add(
        rect(
          avenue.x,
          (northZ + southZ) / 2,
          avenue.roadwayWidth,
          southZ - northZ,
          ASPHALT,
          0.06,
        ),
      );
    }
    for (const street of coreStreets) {
      this.group.add(
        rect(
          (westX + eastX) / 2,
          street.z,
          eastX - westX,
          street.roadwayWidth,
          ASPHALT,
          0.09,
        ),
      );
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
    this.group.add(ribbon(southPoints, BROADWAY.roadwayWidth, ASPHALT, 0.12));
    this.group.add(ribbon(northPoints, BROADWAY.roadwayWidth, ASPHALT, 0.12));

    // Pedestrian plazas: 42nd–45th (Broadway east of 7th) and
    // 45th–47th (Broadway west of 7th). 7th Ave roadway edge is the
    // plaza boundary on the avenue side.
    const seventhHalfRoad = AVENUES.find((a) => a.label === '7th')!.roadwayWidth / 2;
    const plazaSouth: Vec2[] = [
      { x: seventhHalfRoad, z: 0 },
      { x: broadwayXAtZ(0) + BROADWAY.roadwayWidth / 2, z: 0 },
      { x: broadwayXAtZ(-85.5) + BROADWAY.roadwayWidth / 2, z: -85.5 },
      { x: broadwayXAtZ(-164.9) + BROADWAY.roadwayWidth / 2, z: -164.9 },
      { x: seventhHalfRoad, z: -244.6 },
    ];
    const plazaNorth: Vec2[] = [
      { x: -seventhHalfRoad, z: -244.6 },
      { x: broadwayXAtZ(-324.5) - BROADWAY.roadwayWidth / 2, z: -324.5 },
      { x: broadwayXAtZ(-403.4) - BROADWAY.roadwayWidth / 2, z: -403.4 },
      { x: -seventhHalfRoad, z: -403.4 },
    ];
    this.group.add(flatPolygon(plazaSouth, PLAZA, 0.18));
    this.group.add(flatPolygon(plazaNorth, PLAZA, 0.18));
    // Broadway's own roadway bed through the bowtie is pedestrian too.
    const bowtiePoints = BROADWAY_CENTRELINE.filter(
      (p) => p.z <= 0 && p.z >= -403.4,
    );
    this.group.add(ribbon(bowtiePoints, BROADWAY.roadwayWidth, PLAZA, 0.15));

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
    const geometry = new THREE.PlaneGeometry(1.1, 3.2);
    geometry.rotateX(-Math.PI / 2);
    const instanced = new THREE.InstancedMesh(geometry, MARKING, transforms.length);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    transforms.forEach((t, i) => {
      quaternion.setFromAxisAngle(up, t.rotation);
      matrix.compose(
        new THREE.Vector3(t.x, 0.24, t.z),
        quaternion,
        new THREE.Vector3(1, 1, 1),
      );
      instanced.setMatrixAt(i, matrix);
    });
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
      matrix.makeTranslation(p.x, 0.21, p.z);
      instanced.setMatrixAt(i, matrix);
    });
    this.group.add(instanced);
  }
}
