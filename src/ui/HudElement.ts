/**
 * <brave-hud>: start overlay, crosshair, location readout, controls help,
 * and the debug/development HUD (toggle with the backtick key) showing
 * copyable position/heading diagnostics for reporting issues precisely.
 * Dispatches a bubbling `brave-start` event when the player clicks Play.
 */
export class HudElement extends HTMLElement {
  #location: HTMLDivElement;
  #nearest: HTMLDivElement;
  #overlay: HTMLDivElement;
  #mode: HTMLDivElement;
  #layers: HTMLDivElement;
  #debugPanel: HTMLDivElement;
  #debugText: HTMLPreElement;
  #copyButton: HTMLButtonElement;
  #debugVisible = false;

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
        .layers { left: 14px; bottom: 52px; font-size: 12.5px; opacity: 0.9; }
        .layers:empty { display: none; }
        .mode { right: 14px; top: 14px; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.08em; }
        .debug {
          position: absolute;
          right: 14px;
          top: 52px;
          display: none;
          align-items: flex-start;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(8, 12, 18, 0.78);
          backdrop-filter: blur(4px);
          pointer-events: auto;
          max-width: min(86vw, 420px);
          &.visible { display: flex; }
          & pre {
            margin: 0;
            font-family: ui-monospace, Consolas, monospace;
            font-size: 12.5px;
            line-height: 1.5;
            white-space: pre-wrap;
            word-break: break-word;
          }
          & button {
            flex: none;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            font: inherit;
            font-size: 12px;
            font-weight: 600;
            padding: 5px 9px;
            border: 1px solid rgba(255,255,255,0.35);
            border-radius: 8px;
            background: rgba(255,255,255,0.1);
            color: #f4f6f8;
            cursor: pointer;
            &:hover { background: rgba(255,255,255,0.22); }
          }
        }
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
      <div class="debug">
        <pre></pre>
        <button type="button" title="Copy diagnostics to clipboard" aria-label="Copy diagnostics to clipboard">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          <span>Copy</span>
        </button>
      </div>
      <div class="pill layers"></div>
      <div class="pill help">WASD move · Shift run · F fly (Space up · C down) · V overview · M map · 1-4 building layers · R reset · \` debug</div>
      <div class="overlay">
        <h1>Brave Square</h1>
        <p>Explore Times Square on foot — 41st to 48th St, 6th to 8th Ave,
           Broadway included. Buildings are real footprints and roof heights
           from NYC Open Data, extruded as simple massing models.</p>
        <button type="button">▶ Play</button>
        <p class="keys">Click Play, then WASD + mouse. Shift to run.
           F toggles fly mode (Space up, C down); toggling it off drops you
           onto the street or rooftop below. V for aerial overview, M for
           minimap. Touch: left stick + drag to look, FLY button to fly.</p>
      </div>
    `;
    this.#location = shadow.querySelector('.location')!;
    this.#nearest = shadow.querySelector('.nearest')!;
    this.#overlay = shadow.querySelector('.overlay')!;
    this.#mode = shadow.querySelector('.mode')!;
    this.#layers = shadow.querySelector('.layers')!;
    this.#debugPanel = shadow.querySelector('.debug')!;
    this.#debugText = shadow.querySelector('.debug pre')!;
    this.#copyButton = shadow.querySelector('.debug button')!;
    shadow.querySelector('.overlay button')!.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('brave-start', { bubbles: true }));
    });
    this.#copyButton.addEventListener('click', () => {
      void this.#copyDebug();
    });
  }

  setLayerState(text: string): void {
    this.#layers.textContent = text;
  }

  get debugVisible(): boolean {
    return this.#debugVisible;
  }

  /** Toggle the debug/development HUD; returns its new visibility. */
  toggleDebug(): boolean {
    this.#debugVisible = !this.#debugVisible;
    this.#debugPanel.classList.toggle('visible', this.#debugVisible);
    return this.#debugVisible;
  }

  setDebug(text: string): void {
    if (this.#debugText.textContent !== text) {
      this.#debugText.textContent = text;
    }
  }

  async #copyDebug(): Promise<void> {
    const text = this.#debugText.textContent ?? '';
    const label = this.#copyButton.querySelector('span')!;
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = 'Copied';
    } catch {
      // Clipboard API unavailable (permissions/insecure context): fall
      // back to a temporary textarea + execCommand.
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      label.textContent = ok ? 'Copied' : 'Copy failed';
    }
    window.setTimeout(() => {
      label.textContent = 'Copy';
    }, 1600);
  }

  setLocation(text: string): void {
    if (this.#location.textContent !== text) this.#location.textContent = text;
  }

  setNearest(text: string): void {
    if (this.#nearest.textContent !== text) this.#nearest.textContent = text;
  }

  setMode(mode: 'walk' | 'fly' | 'overview'): void {
    this.#mode.textContent =
      mode === 'walk' ? 'Walk' : mode === 'fly' ? 'Fly' : 'Overview';
  }

  showOverlay(show: boolean): void {
    this.#overlay.classList.toggle('hidden', !show);
  }
}

customElements.define('brave-hud', HudElement);
