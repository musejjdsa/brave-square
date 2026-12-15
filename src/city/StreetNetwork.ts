import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import { AVENUES, CORE_ROAD_EXTENT, CROSS_STREETS } from './grid.ts';
import type { Vec2 } from './grid.ts';

const ASPHALT = new THREE.MeshLambertMaterial({ color: 0x3a3d40 });
const MARKING = new THREE.MeshBasicMaterial({
  color: 0xf2f2ea,
  transparent: true,
  opacity: 0.75,
});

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
 * One road-coloured plane spanning the full closed grid at the
 * roadway datum (Sampson's editor edit, 2026-12-15: avenue/cross
 * asphalt, Broadway ribbons and plaza prisms deleted, replaced by
 * this single plane), with crosswalks and lane dashes above it.
 * Sidewalk/block slabs (Ground.ts) sit 0.15 m above it.
 */
export class StreetNetwork extends SceneComponent {
  constructor() {
    super('streets');
    const { northZ, southZ, westX, eastX } = CORE_ROAD_EXTENT;
    const roadPlane = rect(
      (westX + eastX) / 2,
      (northZ + southZ) / 2,
      eastX - westX,
      southZ - northZ,
      ASPHALT,
      0,
    );
    roadPlane.name = 'road-plane';
    this.group.add(roadPlane);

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
