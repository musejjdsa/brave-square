import * as THREE from 'three';
import type { CollisionWorld } from '../city/CollisionWorld.ts';
import { SPAWN } from '../city/grid.ts';

export interface MoveInput {
  /** -1 (back) .. 1 (forward) */
  forward: number;
  /** -1 (left) .. 1 (right) */
  strafe: number;
  sprint: boolean;
  /** -1 (descend) .. 1 (rise); fly mode only. */
  vertical?: number;
}

/**
 * One gravity step toward `surfaceY`. Returns the new feet height and
 * vertical velocity; lands exactly on the surface (street, plaza or
 * building roof) with velocity zeroed.
 */
export const fallStep = (
  y: number,
  vy: number,
  surfaceY: number,
  dt: number,
): { y: number; vy: number; landed: boolean } => {
  if (y <= surfaceY) return { y: surfaceY, vy: 0, landed: true };
  const nextVy = Math.max(vy - 22 * dt, -55);
  const nextY = y + nextVy * dt;
  return nextY <= surfaceY
    ? { y: surfaceY, vy: 0, landed: true }
    : { y: nextY, vy: nextVy, landed: false };
};

/**
 * First-person, to scale: eye height 1.7 m, walk 5 m/s, Shift sprint
 * 12 m/s. Pointer lock look with drag-look fallback. Heading is radians
 * clockwise from grid-north (0 = looking north up 7th Ave).
 *
 * Fly mode (F): WASD follows the look direction, Space rises, C descends,
 * Shift boosts. Toggling fly off drops the player under gravity onto the
 * nearest surface below — street, plaza, or a building roof — and walking
 * then continues at that height until an edge, where they fall again.
 */
export class FirstPersonController {
  x: number = SPAWN.x;
  z: number = SPAWN.z;
  /** Feet height above ground datum (0 = street level). */
  y = 0;
  flying = false;
  #vy = 0;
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
    this.y = 0;
    this.#vy = 0;
    this.flying = false;
    this.heading = (SPAWN.headingDeg * Math.PI) / 180;
    this.pitch = 0;
  };

  /** Vertical velocity while falling (m/s, negative = descending). */
  get verticalVelocity(): number {
    return this.#vy;
  }

  /** Toggle fly mode. Turning it off starts a gravity drop to the surface below. */
  toggleFly = (): boolean => {
    this.flying = !this.flying;
    this.#vy = 0;
    return this.flying;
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
      vertical:
        (has('Space', 'PageUp') ? 1 : 0) - (has('KeyC', 'PageDown') ? 1 : 0),
    };
  }

  update(dt: number, collision: CollisionWorld, extra?: MoveInput): void {
    const keys = this.#keyboardInput();
    const input: MoveInput = {
      forward: Math.max(-1, Math.min(1, keys.forward + (extra?.forward ?? 0))),
      strafe: Math.max(-1, Math.min(1, keys.strafe + (extra?.strafe ?? 0))),
      sprint: keys.sprint || (extra?.sprint ?? false),
      vertical: Math.max(
        -1,
        Math.min(1, (keys.vertical ?? 0) + (extra?.vertical ?? 0)),
      ),
    };
    const speed = this.flying
      ? input.sprint
        ? 42
        : 18
      : input.sprint
        ? 12
        : 5;
    // In fly mode forward follows the look pitch; on foot it stays level.
    const pitchFactor = this.flying ? Math.cos(this.pitch) : 1;
    const forwardVec = {
      x: Math.sin(this.heading) * pitchFactor,
      z: -Math.cos(this.heading) * pitchFactor,
    };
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
    // Sub-step so sprinting/flying cannot tunnel through thin facades.
    // Height-aware: only facades taller than the feet block movement.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < steps; i++) {
      const next = collision.move(
        this.x,
        this.z,
        dx / steps,
        dz / steps,
        this.radius,
        this.y,
      );
      this.x = next.x;
      this.z = next.z;
    }

    if (this.flying) {
      const rise =
        (this.flying ? Math.sin(this.pitch) * input.forward : 0) +
        (input.vertical ?? 0);
      this.y = Math.max(
        collision.surfaceHeightAt(this.x, this.z),
        Math.min(420, this.y + rise * speed * 0.75 * dt),
      );
      this.#vy = 0;
    } else {
      // Gravity: drop to the nearest surface below (street or roof).
      const surface = collision.surfaceHeightAt(this.x, this.z);
      if (this.y > surface + 0.3) {
        const next = fallStep(this.y, this.#vy, surface, dt);
        this.y = next.y;
        this.#vy = next.vy;
      } else {
        // Grounded: step onto/off curbs and low roofs, smoothed over
        // ~60 ms so the camera rises/dips instead of snapping 0.15 m.
        const delta = surface - this.y;
        const maxStep = 2.5 * dt;
        this.y += Math.max(-maxStep, Math.min(maxStep, delta));
        this.#vy = 0;
      }
    }
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    camera.position.set(this.x, this.y + this.eyeHeight, this.z);
    const direction = new THREE.Vector3(
      Math.sin(this.heading) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.heading) * Math.cos(this.pitch),
    );
    camera.lookAt(camera.position.clone().add(direction));
  }
}
