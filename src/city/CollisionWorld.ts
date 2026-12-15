import { distanceToFootprint, footprintBBox } from '../core/geometry.ts';
import type { BBox } from '../core/geometry.ts';
import { AVENUES, CROSS_STREETS } from './grid.ts';
import type { BuildingRecord } from '../buildings/types.ts';

interface Collider {
  record: BuildingRecord;
  bbox: BBox;
}

/**
 * Player collision: spatial hash over building footprints, axis-separated
 * movement resolution (slide along facades), and invisible boundary walls
 * at the outer building lines of the closed grid — aligned with the
 * gap-filler facades that seal each street exit.
 */
export class CollisionWorld {
  readonly #cellSize = 40;
  readonly #hash = new Map<string, Collider[]>();
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };

  constructor(records: readonly BuildingRecord[]) {
    for (const record of records) {
      const collider: Collider = { record, bbox: footprintBBox(record.footprint) };
      const minCellX = Math.floor(collider.bbox.minX / this.#cellSize);
      const maxCellX = Math.floor(collider.bbox.maxX / this.#cellSize);
      const minCellZ = Math.floor(collider.bbox.minZ / this.#cellSize);
      const maxCellZ = Math.floor(collider.bbox.maxZ / this.#cellSize);
      for (let cx = minCellX; cx <= maxCellX; cx++) {
        for (let cz = minCellZ; cz <= maxCellZ; cz++) {
          const key = `${cx},${cz}`;
          this.#hash.set(key, [...(this.#hash.get(key) ?? []), collider]);
        }
      }
    }
    const west = AVENUES.find((a) => a.label === '8th')!;
    const east = AVENUES.find((a) => a.label === '6th')!;
    const north = CROSS_STREETS.find((s) => s.number === 48)!;
    const south = CROSS_STREETS.find((s) => s.number === 41)!;
    this.bounds = {
      minX: west.x - west.rowWidth / 2,
      maxX: east.x + east.rowWidth / 2,
      minZ: north.z - north.rowWidth / 2,
      maxZ: south.z + south.rowWidth / 2,
    };
  }

  /** True if a circle of `radius` at (x, z) intersects any building/wall. */
  collides(x: number, z: number, radius: number): boolean {
    if (
      x < this.bounds.minX + radius ||
      x > this.bounds.maxX - radius ||
      z < this.bounds.minZ + radius ||
      z > this.bounds.maxZ - radius
    ) {
      return true;
    }
    const cellX = Math.floor(x / this.#cellSize);
    const cellZ = Math.floor(z / this.#cellSize);
    const seen = new Set<string>();
    for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
      for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
        for (const collider of this.#hash.get(`${cx},${cz}`) ?? []) {
          if (seen.has(collider.record.id)) continue;
          seen.add(collider.record.id);
          const { bbox } = collider;
          if (
            x < bbox.minX - radius || x > bbox.maxX + radius ||
            z < bbox.minZ - radius || z > bbox.maxZ + radius
          ) {
            continue;
          }
          if (distanceToFootprint(x, z, collider.record.footprint) < radius) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * Move from (x, z) by (dx, dz), resolving each axis separately so the
   * player slides along facades instead of sticking.
   */
  move(
    x: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
  ): { x: number; z: number } {
    let nextX = x;
    let nextZ = z;
    if (!this.collides(x + dx, z, radius)) nextX = x + dx;
    if (!this.collides(nextX, z + dz, radius)) nextZ = z + dz;
    return { x: nextX, z: nextZ };
  }
}
