import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import {
  AVENUES,
  BROADWAY,
  BROADWAY_CENTRELINE,
  CORE_ROAD_EXTENT,
  CROSS_STREETS,
  CURB_HEIGHT,
  RING_BOUNDS,
} from './grid.ts';
import type { Vec2 } from './grid.ts';

/**
 * Ground with a true curb: roadways sit at the 0 datum, sidewalks,
 * plazas and block interiors are raised CURB_HEIGHT (0.15 m) above it.
 * Block slabs run curb-to-curb (their sides are the curb faces), clipped
 * where Broadway's diagonal roadway cuts through a block. Outside the
 * closed grid there are no roads, so the ground plane there is flush
 * with the sidewalk height; inside the grid a base plane at the roadway
 * datum shows through only where no asphalt/slab covers it.
 */

// Broadway as a straight strip for clipping slabs (centreline endpoints).
const stripStart = BROADWAY_CENTRELINE[0]!;
const stripEnd = BROADWAY_CENTRELINE[BROADWAY_CENTRELINE.length - 1]!;
const stripDir = {
  x: stripEnd.x - stripStart.x,
  z: stripEnd.z - stripStart.z,
};
const stripLength = Math.hypot(stripDir.x, stripDir.z);
const stripNormal = {
  x: -stripDir.z / stripLength,
  z: stripDir.x / stripLength,
};
const broadwayDistance = (p: Vec2): number =>
  (p.x - stripStart.x) * stripNormal.x + (p.z - stripStart.z) * stripNormal.z;

/**
 * Sutherland–Hodgman clip keeping the side of Broadway where
 * sign * signedDistance >= min (sign +1: east side, -1: west side).
 */
const clipBroadwaySide = (polygon: Vec2[], sign: 1 | -1, min: number): Vec2[] => {
  const out: Vec2[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i]!;
    const previous = polygon[(i + polygon.length - 1) % polygon.length]!;
    const dCurrent = sign * broadwayDistance(current);
    const dPrevious = sign * broadwayDistance(previous);
    const inCurrent = dCurrent >= min;
    const inPrevious = dPrevious >= min;
    if (inCurrent !== inPrevious) {
      const t = (min - dPrevious) / (dCurrent - dPrevious);
      out.push({
        x: previous.x + (current.x - previous.x) * t,
        z: previous.z + (current.z - previous.z) * t,
      });
    }
    if (inCurrent) out.push(current);
  }
  return out;
};

/** Raised prism (sidewalk slab) from a footprint polygon, top at CURB_HEIGHT. */
const slabPrism = (polygon: Vec2[], material: THREE.Material, height = CURB_HEIGHT): THREE.Mesh => {
  const shape = new THREE.Shape(
    polygon.map((p) => new THREE.Vector2(p.x, -p.z)),
  );
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
  });
  geometry.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geometry, material);
};

export class Ground extends SceneComponent {
  constructor() {
    super('ground');

    const ringWest = RING_BOUNDS.west - 120;
    const ringEast = RING_BOUNDS.east + 120;
    const ringNorth = RING_BOUNDS.north - 120;
    const ringSouth = RING_BOUNDS.south + 120;
    const sidewalkMaterial = new THREE.MeshLambertMaterial({
      color: 0xb9bcb6,
    });

    // Outside the closed grid: sidewalk-height prism (0.15 m tall,
    // like the block slabs) with a hole where the grid's
    // roadways/slabs are.
    const outerShape = new THREE.Shape([
      new THREE.Vector2(ringWest, -ringSouth),
      new THREE.Vector2(ringEast, -ringSouth),
      new THREE.Vector2(ringEast, -ringNorth),
      new THREE.Vector2(ringWest, -ringNorth),
    ]);
    const hole = new THREE.Path([
      new THREE.Vector2(CORE_ROAD_EXTENT.westX, -CORE_ROAD_EXTENT.southZ),
      new THREE.Vector2(CORE_ROAD_EXTENT.westX, -CORE_ROAD_EXTENT.northZ),
      new THREE.Vector2(CORE_ROAD_EXTENT.eastX, -CORE_ROAD_EXTENT.northZ),
      new THREE.Vector2(CORE_ROAD_EXTENT.eastX, -CORE_ROAD_EXTENT.southZ),
    ]);
    outerShape.holes.push(hole);
    const outsideGeometry = new THREE.ExtrudeGeometry(outerShape, {
      depth: CURB_HEIGHT,
      bevelEnabled: false,
    });
    outsideGeometry.rotateX(-Math.PI / 2);
    const outside = new THREE.Mesh(outsideGeometry, sidewalkMaterial);
    outside.name = 'ground-outside-grid';
    // Top 2 mm below slab tops so the seam at the grid edge cannot
    // z-fight; the prism still stands a full curb height tall.
    outside.position.y = -0.002;
    this.group.add(outside);

    // Inside the grid: roadway-datum base under the asphalt.
    const base = new THREE.Mesh(
      new THREE.PlaneGeometry(
        CORE_ROAD_EXTENT.eastX - CORE_ROAD_EXTENT.westX,
        CORE_ROAD_EXTENT.southZ - CORE_ROAD_EXTENT.northZ,
      ),
      new THREE.MeshLambertMaterial({ color: 0x8f948e }),
    );
    base.name = 'ground-core-base';
    base.rotation.x = -Math.PI / 2;
    base.position.set(
      (CORE_ROAD_EXTENT.westX + CORE_ROAD_EXTENT.eastX) / 2,
      0,
      (CORE_ROAD_EXTENT.northZ + CORE_ROAD_EXTENT.southZ) / 2,
    );
    this.group.add(base);

    // Block slabs curb-to-curb: sidewalk + block interior at curb height,
    // sides forming the curb faces. Broadway's roadway strip is clipped
    // out so its asphalt sits in the diagonal cut — except through the
    // bowtie (42nd-47th), where the raised walk-area polygon covers the
    // bed: there slabs stay unclipped (2 mm lower, under the walk-area)
    // so no diagonal seam/gap crosses the cross-street curb lines.
    const slabMaterial = new THREE.MeshLambertMaterial({ color: 0xc4c7c0 });
    // Slabs only inside the closed grid; outside it the single
    // sidewalk-height plane above is the only ground piece (legacy
    // far disc / outside-ring slabs removed).
    const avenues = AVENUES.filter((a) => ['8th', '7th', '6th'].includes(a.label)).sort(
      (a, b) => a.x - b.x,
    );
    const streets = CROSS_STREETS.filter((s) => s.number >= 41 && s.number <= 48).sort(
      (a, b) => a.z - b.z,
    );
    const halfBroadway = BROADWAY.roadwayWidth / 2;
    for (let i = 0; i < avenues.length - 1; i++) {
      for (let j = 0; j < streets.length - 1; j++) {
        const west = avenues[i]!.x + avenues[i]!.roadwayWidth / 2;
        const east = avenues[i + 1]!.x - avenues[i + 1]!.roadwayWidth / 2;
        const north = streets[j]!.z + streets[j]!.roadwayWidth / 2;
        const south = streets[j + 1]!.z - streets[j + 1]!.roadwayWidth / 2;
        const block: Vec2[] = [
          { x: west, z: north },
          { x: east, z: north },
          { x: east, z: south },
          { x: west, z: south },
        ];
        const inBowtie = south <= 0 && north >= -403.4;
        if (inBowtie) {
          this.group.add(slabPrism(block, slabMaterial, CURB_HEIGHT - 0.002));
        } else {
          for (const piece of [
            clipBroadwaySide(block, 1, halfBroadway),
            clipBroadwaySide(block, -1, halfBroadway),
          ]) {
            if (piece.length >= 3) {
              this.group.add(slabPrism(piece, slabMaterial));
            }
          }
        }
      }
    }
  }
}
