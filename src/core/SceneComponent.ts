import * as THREE from 'three';

/**
 * Base class for everything that lives in the scene graph.
 * Subclasses build their meshes into `group`; the app calls `update`
 * once per frame and `dispose` on teardown.
 */
export abstract class SceneComponent {
  readonly group = new THREE.Group();

  constructor(name: string) {
    this.group.name = name;
  }

  /** Per-frame hook. `dt` is seconds since the previous frame. */
  update(_dt: number): void {}

  addTo(parent: THREE.Object3D): this {
    // Everything gets a name (editor outliner / scene JSON): any
    // unnamed descendant is named after its component + index.
    let index = 0;
    this.group.traverse((object) => {
      if (!object.name) object.name = `${this.group.name}-${index++}`;
    });
    parent.add(this.group);
    return this;
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
