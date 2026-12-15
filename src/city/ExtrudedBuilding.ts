import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import type { BuildingRecord } from '../buildings/types.ts';

/** Shared materials per colour so 700 buildings stay cheap. */
const materialCache = new Map<string, THREE.Material[]>();

const materialsFor = (color: string): THREE.Material[] => {
  const cached = materialCache.get(color);
  if (cached) return cached;
  const wall = new THREE.MeshLambertMaterial({ color });
  const lid = new THREE.MeshLambertMaterial({
    color: new THREE.Color(color).multiplyScalar(0.72),
  });
  // ExtrudeGeometry group 0 = caps (roof), group 1 = walls.
  const materials = [lid, wall];
  materialCache.set(color, materials);
  return materials;
};

const edgeMaterial = new THREE.LineBasicMaterial({
  color: 0x2b2b2b,
  transparent: true,
  opacity: 0.16,
});

/**
 * One building as a single extrusion of its real footprint to roof height.
 * Refinement path: subclass or extend this per building (setbacks, signs,
 * spire) — the record already carries name/tenants/notes for that work.
 */
export class ExtrudedBuilding extends SceneComponent {
  readonly record: BuildingRecord;

  constructor(record: BuildingRecord, options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    for (const polygon of record.footprint) {
      // Shape space (x, y) maps to world (x, z=-y) after rotateX(-90°),
      // and the extrusion depth becomes world +y (up).
      const shape = new THREE.Shape(
        polygon.outer.map(([x, z]) => new THREE.Vector2(x, -z)),
      );
      for (const hole of polygon.holes) {
        shape.holes.push(
          new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))),
        );
      }
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: record.heightM,
        bevelEnabled: false,
      });
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, materialsFor(record.color));
      mesh.name = record.id;
      mesh.name = record.id;
      this.group.add(mesh);
      if (options.edges) {
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry, 25),
          edgeMaterial,
        );
        edges.name = `${record.id}-edges`;
        this.group.add(edges);
      }
    }
  }
}
