import * as THREE from 'three';
import { SceneComponent } from '../core/SceneComponent.ts';
import { AVENUES, CROSS_STREETS, RING_BOUNDS } from './grid.ts';

/**
 * Flat ground (the demo ignores ground elevation): a distant city-coloured
 * disc, the accurate ring's sidewalk plane, and raised block slabs so the
 * sidewalk margin around each building reads clearly.
 */
export class Ground extends SceneComponent {
  constructor() {
    super('ground');

    const far = new THREE.Mesh(
      new THREE.CircleGeometry(3200, 48),
      new THREE.MeshLambertMaterial({ color: 0x9aa39b }),
    );
    far.rotation.x = -Math.PI / 2;
    far.position.y = -0.05;
    this.group.add(far);

    const ringWidth = RING_BOUNDS.east - RING_BOUNDS.west + 240;
    const ringDepth = RING_BOUNDS.south - RING_BOUNDS.north + 240;
    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(ringWidth, ringDepth),
      new THREE.MeshLambertMaterial({ color: 0xb9bcb6 }),
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(
      (RING_BOUNDS.west + RING_BOUNDS.east) / 2,
      0,
      (RING_BOUNDS.north + RING_BOUNDS.south) / 2,
    );
    this.group.add(sidewalk);

    // Block slabs between building lines.
    const slabMaterial = new THREE.MeshLambertMaterial({ color: 0xc4c7c0 });
    const avenues = [...AVENUES].sort((a, b) => a.x - b.x);
    const streets = [...CROSS_STREETS].sort((a, b) => a.z - b.z);
    for (let i = 0; i < avenues.length - 1; i++) {
      for (let j = 0; j < streets.length - 1; j++) {
        const west = avenues[i]!.x + avenues[i]!.rowWidth / 2;
        const east = avenues[i + 1]!.x - avenues[i + 1]!.rowWidth / 2;
        const north = streets[j]!.z + streets[j]!.rowWidth / 2;
        const south = streets[j + 1]!.z - streets[j + 1]!.rowWidth / 2;
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(east - west, 0.12, south - north),
          slabMaterial,
        );
        slab.position.set((west + east) / 2, 0.06, (north + south) / 2);
        this.group.add(slab);
      }
    }
  }
}
