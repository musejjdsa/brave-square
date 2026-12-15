import * as THREE from 'three';

/**
 * Aerial overview (toggle with V): drag to orbit the core grid,
 * wheel to zoom, WASD/arrows to pan the target. For checking the
 * layout against the real Times Square, not for walking.
 */
export class OverviewController {
  target = new THREE.Vector3(0, 0, -200);
  azimuth = Math.PI; // looking north across the grid from the south
  elevation = 0.85; // radians above horizon
  distance = 780;
  #dragging = false;
  #lastPointer = { x: 0, y: 0 };
  #keys = new Set<string>();
  enabled = false;

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (event) => {
      if (!this.enabled || event.pointerType !== 'mouse') return;
      this.#dragging = true;
      this.#lastPointer = { x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointermove', (event) => {
      if (!this.enabled || !this.#dragging) return;
      this.azimuth -= (event.clientX - this.#lastPointer.x) * 0.005;
      this.elevation = Math.max(
        0.12,
        Math.min(1.45, this.elevation + (event.clientY - this.#lastPointer.y) * 0.005),
      );
      this.#lastPointer = { x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointerup', () => {
      this.#dragging = false;
    });
    canvas.addEventListener(
      'wheel',
      (event) => {
        if (!this.enabled) return;
        event.preventDefault();
        this.distance = Math.max(
          120,
          Math.min(2200, this.distance * (event.deltaY > 0 ? 1.1 : 0.9)),
        );
      },
      { passive: false },
    );
    window.addEventListener('keydown', (event) => this.#keys.add(event.code));
    window.addEventListener('keyup', (event) => this.#keys.delete(event.code));
  }

  update(dt: number): void {
    if (!this.enabled) return;
    const panSpeed = this.distance * 0.55 * dt;
    const forward = new THREE.Vector3(
      Math.sin(this.azimuth),
      0,
      Math.cos(this.azimuth),
    );
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    if (this.#keys.has('KeyW') || this.#keys.has('ArrowUp')) {
      this.target.addScaledVector(forward, -panSpeed);
    }
    if (this.#keys.has('KeyS') || this.#keys.has('ArrowDown')) {
      this.target.addScaledVector(forward, panSpeed);
    }
    if (this.#keys.has('KeyA') || this.#keys.has('ArrowLeft')) {
      this.target.addScaledVector(right, panSpeed);
    }
    if (this.#keys.has('KeyD') || this.#keys.has('ArrowRight')) {
      this.target.addScaledVector(right, -panSpeed);
    }
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    const horizontal = Math.cos(this.elevation) * this.distance;
    camera.position.set(
      this.target.x + Math.sin(this.azimuth) * horizontal,
      Math.sin(this.elevation) * this.distance,
      this.target.z + Math.cos(this.azimuth) * horizontal,
    );
    camera.lookAt(this.target);
  }
}
