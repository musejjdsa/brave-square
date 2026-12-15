/**
 * <brave-hud>: start overlay, crosshair, location readout, controls help.
 * Dispatches a bubbling `brave-start` event when the player clicks Play.
 */
export class HudElement extends HTMLElement {
  #location: HTMLDivElement;
  #nearest: HTMLDivElement;
  #overlay: HTMLDivElement;
  #mode: HTMLDivElement;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host {
          position: fixed;
          inset: 0;
          pointer-events: none;
          font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          color: #f4f6f8;
          z-index: 10;
        }
        .crosshair {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 6px;
          height: 6px;
          margin: -3px 0 0 -3px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.85);
          box-shadow: 0 0 4px rgba(0, 0, 0, 0.6);
        }
        .pill {
          position: absolute;
          padding: 6px 12px;
          border-radius: 999px;
          background: rgba(12, 16, 22, 0.62);
          backdrop-filter: blur(4px);
          font-size: 14px;
          line-height: 1.35;
          max-width: min(78vw, 520px);
        }
        .location { left: 14px; top: 14px; font-weight: 600; }
        .nearest { left: 14px; top: 52px; font-size: 13px; opacity: 0.92; }
        .nearest:empty { display: none; }
        .help { left: 14px; bottom: 14px; font-size: 12.5px; opacity: 0.9; }
        .mode { right: 14px; top: 14px; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.08em; }
        .overlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 14px;
          background: radial-gradient(ellipse at center, rgba(10,14,20,0.32), rgba(10,14,20,0.72));
          pointer-events: auto;
          text-align: center;
          padding: 24px;
          &.hidden { display: none; }
          & h1 {
            margin: 0;
            font-size: clamp(34px, 7vw, 64px);
            letter-spacing: 0.04em;
            text-shadow: 0 2px 18px rgba(0,0,0,0.55);
          }
          & p { margin: 0; max-width: 560px; font-size: 15px; line-height: 1.5; }
          & button {
            pointer-events: auto;
            font: inherit;
            font-size: 18px;
            font-weight: 700;
            padding: 12px 42px;
            border: 0;
            border-radius: 999px;
            background: #ffb320;
            color: #1c1503;
            cursor: pointer;
            &:hover { background: #ffc44d; }
          }
          & .keys { font-size: 13px; opacity: 0.88; }
        }
      </style>
      <div class="crosshair"></div>
      <div class="pill location"></div>
      <div class="pill nearest"></div>
      <div class="pill mode">Walk</div>
      <div class="pill help">WASD move · Shift run · V overview · M map · R reset</div>
      <div class="overlay">
        <h1>Brave Square</h1>
        <p>Explore Times Square on foot — 41st to 48th St, 6th to 8th Ave,
           Broadway included. Buildings are real footprints and roof heights
           from NYC Open Data, extruded as simple massing models.</p>
        <button type="button">▶ Play</button>
        <p class="keys">Click Play, then WASD + mouse. Shift to run.
           V for aerial overview, M for minimap. Touch: left stick + drag to look.</p>
      </div>
    `;
    this.#location = shadow.querySelector('.location')!;
    this.#nearest = shadow.querySelector('.nearest')!;
    this.#overlay = shadow.querySelector('.overlay')!;
    this.#mode = shadow.querySelector('.mode')!;
    shadow.querySelector('button')!.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('brave-start', { bubbles: true }));
    });
  }

  setLocation(text: string): void {
    if (this.#location.textContent !== text) this.#location.textContent = text;
  }

  setNearest(text: string): void {
    if (this.#nearest.textContent !== text) this.#nearest.textContent = text;
  }

  setMode(mode: 'walk' | 'overview'): void {
    this.#mode.textContent = mode === 'walk' ? 'Walk' : 'Overview';
  }

  showOverlay(show: boolean): void {
    this.#overlay.classList.toggle('hidden', !show);
  }
}

customElements.define('brave-hud', HudElement);
