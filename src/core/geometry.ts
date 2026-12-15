import type { Vec2 } from '../city/grid.ts';

/** A footprint ring: array of [x, z] pairs, not closed (last != first). */
export type Ring = readonly (readonly [number, number])[];

export interface FootprintPolygon {
  outer: Ring;
  holes: readonly Ring[];
}

export const ringArea = (ring: Ring): number => {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i]!;
    const [x2, z2] = ring[(i + 1) % ring.length]!;
    sum += x1 * z2 - x2 * z1;
  }
  return sum / 2;
};

export const footprintArea = (footprint: readonly FootprintPolygon[]): number =>
  footprint.reduce(
    (total, poly) =>
      total +
      Math.abs(ringArea(poly.outer)) -
      poly.holes.reduce((h, hole) => h + Math.abs(ringArea(hole)), 0),
    0,
  );

export const footprintCentroid = (footprint: readonly FootprintPolygon[]): Vec2 => {
  let area = 0;
  let cx = 0;
  let cz = 0;
  const accumulate = (ring: Ring, sign: number): void => {
    let a = 0;
    let rx = 0;
    let rz = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i]!;
      const [x2, z2] = ring[(i + 1) % ring.length]!;
      const cross = x1 * z2 - x2 * z1;
      a += cross;
      rx += (x1 + x2) * cross;
      rz += (z1 + z2) * cross;
    }
    a /= 2;
    if (Math.abs(a) < 1e-9) return;
    const weight = sign * Math.abs(a);
    area += weight;
    cx += (rx / (6 * a)) * weight;
    cz += (rz / (6 * a)) * weight;
  };
  for (const poly of footprint) {
    accumulate(poly.outer, 1);
    for (const hole of poly.holes) accumulate(hole, -1);
  }
  if (Math.abs(area) < 1e-9) {
    const first = footprint[0]?.outer[0] ?? [0, 0];
    return { x: first[0], z: first[1] };
  }
  return { x: cx / area, z: cz / area };
};

export interface BBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const footprintBBox = (footprint: readonly FootprintPolygon[]): BBox => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of footprint) {
    for (const [x, z] of poly.outer) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  return { minX, maxX, minZ, maxZ };
};

export const pointInRing = (x: number, z: number, ring: Ring): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]!;
    const [xj, zj] = ring[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
};

export const pointInFootprint = (
  x: number,
  z: number,
  footprint: readonly FootprintPolygon[],
): boolean =>
  footprint.some(
    (poly) =>
      pointInRing(x, z, poly.outer) && !poly.holes.some((hole) => pointInRing(x, z, hole)),
  );

export const distancePointToSegment = (
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number => {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return Math.hypot(px - cx, pz - cz);
};

/** Minimum distance from a point to any footprint edge (0 if inside). */
export const distanceToFootprint = (
  x: number,
  z: number,
  footprint: readonly FootprintPolygon[],
): number => {
  if (pointInFootprint(x, z, footprint)) return 0;
  let best = Infinity;
  for (const poly of footprint) {
    for (const ring of [poly.outer, ...poly.holes]) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i]!;
        const [bx, bz] = ring[(i + 1) % ring.length]!;
        best = Math.min(best, distancePointToSegment(x, z, ax, az, bx, bz));
      }
    }
  }
  return best;
};
