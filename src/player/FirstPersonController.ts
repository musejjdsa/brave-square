import * as THREE from 'three';
import type { CollisionWorld } from '../city/CollisionWorld.ts';
import { SPAWN } from '../city/grid.ts';

export interface MoveInput {
  /** -1 (back) .. 1 (forward) */
  forward: number;
  /** -1 (left) .. 1 (right) */
  strafe: number;
  sprint: boolean;
}

/**
 * First-person, to scale: eye height 1.7 m, walk 5 m/s, Shift sprint
 * 12 m/s. Pointer lock look with drag-look fallback. Heading is radians
 * clockwise from grid-north (0 = looking north up 7th Ave).
 */
export class FirstPersonController {
  x: number = SPAWN.x;
  z: number = SPAWN.z;
  heading = (SPAWN.headingDeg * Math.PI) / 180;
  pitch = 0;
  readonly eyeHeight = 1.7;
  readonly radius = 0.35;
  #keys = new Set<string>();
  #dragging = false;
  #lastPointer = { x: 0, y: 0 };

  #canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    window.addEventListener('keydown', (event) => {
      this.#keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.#keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.#keys.clear());
    document.addEventListener('mousemove', (event) => {
      if (document.pointerLockElement === this.#canvas) {
        this.look(event.movementX, event.movementY);
      } else if (this.#dragging) {
        this.look(
          event.clientX - this.#lastPointer.x,
          event.clientY - this.#lastPointer.y,
        );
        this.#lastPointer = { x: event.clientX, y: event.clientY };
      }
    });
    canvas.addEventListener('pointerdown', (event) => {
      if (document.pointerLockElement !== canvas && event.pointerType === 'mouse') {
        this.#dragging = true;
        this.#lastPointer = { x: event.clientX, y: event.clientY };
      }
    });
    window.addEventListener('pointerup', () => {
      this.#dragging = false;
    });
  }

  look = (dxPixels: number, dyPixels: number): void => {
    this.heading += dxPixels * 0.0022;
    this.pitch = Math.max(
      -1.45,
      Math.min(1.45, this.pitch - dyPixels * 0.0022),
    );
  };

  reset = (): void => {
    this.x = SPAWN.x;
    this.z = SPAWN.z;
    this.heading = (SPAWN.headingDeg * Math.PI) / 180;
    this.pitch = 0;
  };

  #keyboardInput(): MoveInput {
    const has = (...codes: string[]): boolean =>
      codes.some((code) => this.#keys.has(code));
    return {
      forward:
        (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0),
      strafe:
        (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0),
      sprint: has('ShiftLeft', 'ShiftRight'),
    };
  }

  update(dt: number, collision: CollisionWorld, extra?: MoveInput): void {
    const keys = this.#keyboardInput();
    const input: MoveInput = {
      forward: Math.max(-1, Math.min(1, keys.forward + (extra?.forward ?? 0))),
      strafe: Math.max(-1, Math.min(1, keys.strafe + (extra?.strafe ?? 0))),
      sprint: keys.sprint || (extra?.sprint ?? false),
    };
    if (input.forward === 0 && input.strafe === 0) return;
    const speed = input.sprint ? 12 : 5;
    const forwardVec = { x: Math.sin(this.heading), z: -Math.cos(this.heading) };
    const rightVec = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const length = Math.hypot(input.forward, input.strafe) || 1;
    const dx =
      ((forwardVec.x * input.forward + rightVec.x * input.strafe) / length) *
      speed *
      dt;
    const dz =
      ((forwardVec.z * input.forward + rightVec.z * input.strafe) / length) *
      speed *
      dt;
    // Sub-step so sprinting cannot tunnel through thin facades.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < steps; i++) {
      const next = collision.move(this.x, this.z, dx / steps, dz / steps, this.radius);
      this.x = next.x;
      this.z = next.z;
    }
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    camera.position.set(this.x, this.eyeHeight, this.z);
    const direction = new THREE.Vector3(
      Math.sin(this.heading) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.heading) * Math.cos(this.pitch),
    );
    camera.lookAt(camera.position.clone().add(direction));
  }
}
