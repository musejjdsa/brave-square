import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import { SeededRandom } from '../core/SeededRandom.ts';
import { AVENUES, CROSS_STREETS, RING_BOUNDS } from './grid.ts';

/**
 * Deterministic procedural backdrop city beyond the accurate ring, on the
 * extrapolated Manhattan grid (avenue spacing ~274 m, cross streets
 * ~79.5 m). One InstancedMesh of boxes; colour desaturates and heights
 * settle with distance, and scene fog does the rest. Not enterable: the
 * closed grid's boundary walls keep the player inside the core.
 */
export class ProceduralCity extends SceneComponent {
  readonly instanceCount: number;

  constructor(seed = 20261215) {
    super('procedural-city');
    const random = new SeededRandom(seed);

    // Extrapolated centrelines.
    const avenueXs: number[] = AVENUES.map((a) => a.x);
    for (let x = avenueXs[0]! - 274; x > -2100; x -= 274) avenueXs.unshift(x);
    for (let x = avenueXs[avenueXs.length - 1]! + 274; x < 2100; x += 274) {
      avenueXs.push(x);
    }
    const streetZs: number[] = CROSS_STREETS.map((s) => s.z);
    for (let z = streetZs[0]! + 79.5; z < 1700; z += 79.5) streetZs.unshift(z);
    for (let z = streetZs[streetZs.length - 1]! - 79.5; z > -2100; z -= 79.5) {
      streetZs.push(z);
    }
    const sortedStreets = [...streetZs].sort((a, b) => a - b);

    interface Lot {
      x: number;
      z: number;
      width: number;
      depth: number;
      height: number;
      color: THREE.Color;
    }
    const lots: Lot[] = [];
    const coreCentre = { x: 0, z: -200 };

    for (let i = 0; i < avenueXs.length - 1; i++) {
      for (let j = 0; j < sortedStreets.length - 1; j++) {
        const west = avenueXs[i]! + 15.24;
        const east = avenueXs[i + 1]! - 15.24;
        const north = sortedStreets[j]! + 9.14;
        const south = sortedStreets[j + 1]! - 9.14;
        const centreX = (west + east) / 2;
        const centreZ = (north + south) / 2;
        // Keep the accurate core+ring rectangle clear.
        if (
          centreX > RING_BOUNDS.west - 40 &&
          centreX < RING_BOUNDS.east + 40 &&
          centreZ > RING_BOUNDS.north - 40 &&
          centreZ < RING_BOUNDS.south + 40
        ) {
          continue;
        }
        const distance = Math.hypot(centreX - coreCentre.x, centreZ - coreCentre.z);
        if (distance > 2300) continue;
        const detail = Math.max(0, 1 - distance / 2300);

        // Subdivide the block into lots; nearer blocks get finer lots.
        let x = west;
        while (x < east - 12) {
          const lotWidth = Math.min(
            east - x,
            random.range(18, 30 + (1 - detail) * 55),
          );
          const rows = detail > 0.45 && random.next() < 0.7 ? 2 : 1;
          for (let row = 0; row < rows; row++) {
            const depth = (south - north) / rows;
            const height =
              12 +
              Math.pow(random.next(), 2.2) * (150 * detail + 45) +
              (random.next() < 0.04 ? random.range(60, 160) * detail : 0);
            const saturation = 0.05 + detail * 0.13;
            const color = new THREE.Color().setHSL(
              random.range(0.05, 0.13),
              saturation,
              random.range(0.42, 0.62),
            );
            lots.push({
              x: x + lotWidth / 2,
              z: north + depth * (row + 0.5),
              width: Math.max(8, lotWidth - random.range(0.5, 3)),
              depth: Math.max(8, depth - random.range(0.5, 3)),
              height,
              color,
            });
          }
          x += lotWidth;
        }
      }
    }

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.translate(0, 0.5, 0);
    const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const instanced = new THREE.InstancedMesh(geometry, material, lots.length);
    const matrix = new THREE.Matrix4();
    lots.forEach((lot, i) => {
      matrix.compose(
        new THREE.Vector3(lot.x, 0, lot.z),
        new THREE.Quaternion(),
        new THREE.Vector3(lot.width, lot.height, lot.depth),
      );
      instanced.setMatrixAt(i, matrix);
      instanced.setColorAt(i, lot.color);
    });
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    instanced.name = 'generated-backdrop';
    this.group.add(instanced);
    this.instanceCount = lots.length;
  }
}
