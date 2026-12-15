import type { MoveInput } from './FirstPersonController.ts';

/**
 * Touch input: left-half virtual joystick to move, drag on the right
 * half to look, hold the sprint button to run, FLY toggles fly mode
 * (with hold-to-rise/descend buttons while flying). Rendered as plain
 * DOM over the canvas; only appears after the first touch.
 */
export class TouchControls {
  readonly element: HTMLDivElement;
  #joystickId: number | null = null;
  #lookId: number | null = null;
  #joystickOrigin = { x: 0, y: 0 };
  #lookLast = { x: 0, y: 0 };
  #move = { forward: 0, strafe: 0 };
  #sprint = false;
  #vertical = 0;
  onLook: ((dx: number, dy: number) => void) | null = null;
  onToggleFly: (() => void) | null = null;
  #stick: HTMLDivElement;
  #base: HTMLDivElement;
  #flyButton: HTMLButtonElement;
  #upButton: HTMLButtonElement;
  #downButton: HTMLButtonElement;

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'touch-controls';
    this.element.hidden = true;
    this.#base = document.createElement('div');
    this.#base.className = 'touch-joystick-base';
    this.#stick = document.createElement('div');
    this.#stick.className = 'touch-joystick-stick';
    this.#base.append(this.#stick);
    const sprintButton = document.createElement('button');
    sprintButton.className = 'touch-sprint';
    sprintButton.textContent = 'RUN';
    sprintButton.addEventListener('touchstart', (event) => {
      event.preventDefault();
      this.#sprint = true;
    });
    sprintButton.addEventListener('touchend', () => {
      this.#sprint = false;
    });
    const makeButton = (className: string, label: string): HTMLButtonElement => {
      const button = document.createElement('button');
      button.className = className;
      button.textContent = label;
      return button;
    };
    this.#flyButton = makeButton('touch-fly', 'FLY');
    this.#flyButton.addEventListener('touchstart', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.onToggleFly?.();
    });
    this.#upButton = makeButton('touch-up', '▲');
    this.#downButton = makeButton('touch-down', '▼');
    for (const [button, value] of [
      [this.#upButton, 1],
      [this.#downButton, -1],
    ] as const) {
      button.hidden = true;
      button.addEventListener('touchstart', (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.#vertical = value;
      });
      button.addEventListener('touchend', () => {
        if (this.#vertical === value) this.#vertical = 0;
      });
    }
    this.element.append(
      this.#base,
      sprintButton,
      this.#flyButton,
      this.#upButton,
      this.#downButton,
    );

    window.addEventListener(
      'touchstart',
      (event) => {
        this.element.hidden = false;
        for (const touch of event.changedTouches) {
          if (touch.clientX < window.innerWidth / 2 && this.#joystickId === null) {
            this.#joystickId = touch.identifier;
            this.#joystickOrigin = { x: touch.clientX, y: touch.clientY };
            this.#base.style.left = `${touch.clientX - 55}px`;
            this.#base.style.top = `${touch.clientY - 55}px`;
            this.#base.style.opacity = '1';
          } else if (this.#lookId === null) {
            this.#lookId = touch.identifier;
            this.#lookLast = { x: touch.clientX, y: touch.clientY };
          }
        }
      },
      { passive: true },
    );
    window.addEventListener(
      'touchmove',
      (event) => {
        for (const touch of event.changedTouches) {
          if (touch.identifier === this.#joystickId) {
            const dx = touch.clientX - this.#joystickOrigin.x;
            const dy = touch.clientY - this.#joystickOrigin.y;
            const length = Math.hypot(dx, dy);
            const clamp = length > 48 ? 48 / length : 1;
            this.#move = {
              strafe: (dx * clamp) / 48,
              forward: (-dy * clamp) / 48,
            };
            this.#stick.style.transform =
              `translate(${dx * clamp}px, ${dy * clamp}px)`;
          } else if (touch.identifier === this.#lookId) {
            this.onLook?.(
              (touch.clientX - this.#lookLast.x) * 2.2,
              (touch.clientY - this.#lookLast.y) * 2.2,
            );
            this.#lookLast = { x: touch.clientX, y: touch.clientY };
          }
        }
      },
      { passive: true },
    );
    const endTouch = (event: TouchEvent): void => {
      for (const touch of event.changedTouches) {
        if (touch.identifier === this.#joystickId) {
          this.#joystickId = null;
          this.#move = { forward: 0, strafe: 0 };
          this.#stick.style.transform = '';
          this.#base.style.opacity = '0.35';
        }
        if (touch.identifier === this.#lookId) this.#lookId = null;
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);
  }

  /** Reflect fly state: highlight FLY and show rise/descend buttons. */
  setFlying(flying: boolean): void {
    this.#flyButton.classList.toggle('active', flying);
    this.#upButton.hidden = !flying;
    this.#downButton.hidden = !flying;
    if (!flying) this.#vertical = 0;
  }

  input(): MoveInput {
    return { ...this.#move, sprint: this.#sprint, vertical: this.#vertical };
  }
}
