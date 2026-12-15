import {
  AVENUES,
  BROADWAY_CENTRELINE,
  CORE_BOUNDS,
  CORE_ROAD_EXTENT,
  CROSS_STREETS,
  RING_BOUNDS,
  broadwayXAtZ,
} from '../city/grid.ts';
import { ALL_BUILDINGS } from '../buildings/registry.ts';

/**
 * <brave-minimap>: top-down canvas map — footprints (core orange,
 * outside ring blue-grey, gap-fillers red), streets, Broadway, core
 * boundary, labels, and the player arrow. Toggle with M.
 */
export class MinimapElement extends HTMLElement {
  #canvas: HTMLCanvasElement;
  #context: CanvasRenderingContext2D;
  #scale: number;
  #originX: number;
  #originZ: number;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host {
          position: fixed;
          right: 14px;
          bottom: 14px;
          z-index: 10;
          pointer-events: none;
          &.hidden { display: none; }
        }
        canvas {
          display: block;
          border-radius: 12px;
          box-shadow: 0 4px 24px rgba(0, 0, 0, 0.45);
          background: #d7dbd5;
        }
      </style>
      <canvas width="232" height="160"></canvas>
    `;
    this.#canvas = shadow.querySelector('canvas')!;
    this.#context = this.#canvas.getContext('2d')!;
    const pad = 30;
    const width = RING_BOUNDS.east - RING_BOUNDS.west + pad * 2;
    const depth = RING_BOUNDS.south - RING_BOUNDS.north + pad * 2;
    // Canvas height follows the map's aspect ratio (the ring is much
    // wider than deep) so there is no unused whitespace band.
    this.#scale = this.#canvas.width / width;
    this.#canvas.height = Math.ceil(depth * this.#scale);
    this.#originX = RING_BOUNDS.west - pad;
    this.#originZ = RING_BOUNDS.north - pad;
  }

  toggle(): void {
    this.classList.toggle('hidden');
  }

  #px(x: number): number {
    return (x - this.#originX) * this.#scale;
  }

  #pz(z: number): number {
    return (z - this.#originZ) * this.#scale;
  }

  draw(playerX: number, playerZ: number, headingRad: number): void {
    if (this.classList.contains('hidden')) return;
    const ctx = this.#context;
    const { width, height } = this.#canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#d7dbd5';
    ctx.fillRect(0, 0, width, height);

    // Streets: closed grid only, T-shaped at the edges (no roads beyond).
    ctx.fillStyle = '#45494d';
    for (const avenue of AVENUES.filter((a) =>
      ['8th', '7th', '6th'].includes(a.label),
    )) {
      ctx.fillRect(
        this.#px(avenue.x - avenue.roadwayWidth / 2),
        this.#pz(CORE_ROAD_EXTENT.northZ),
        avenue.roadwayWidth * this.#scale,
        (CORE_ROAD_EXTENT.southZ - CORE_ROAD_EXTENT.northZ) * this.#scale,
      );
    }
    for (const street of CROSS_STREETS.filter(
      (s) => s.number >= 41 && s.number <= 48,
    )) {
      ctx.fillRect(
        this.#px(CORE_ROAD_EXTENT.westX),
        this.#pz(street.z - street.roadwayWidth / 2),
        (CORE_ROAD_EXTENT.eastX - CORE_ROAD_EXTENT.westX) * this.#scale,
        street.roadwayWidth * this.#scale,
      );
    }
    ctx.strokeStyle = '#45494d';
    ctx.lineWidth = 18.29 * this.#scale;
    ctx.beginPath();
    [
      { x: broadwayXAtZ(CORE_ROAD_EXTENT.southZ), z: CORE_ROAD_EXTENT.southZ },
      ...BROADWAY_CENTRELINE.filter(
        (point) =>
          point.z < CORE_ROAD_EXTENT.southZ &&
          point.z > CORE_ROAD_EXTENT.northZ,
      ),
      { x: broadwayXAtZ(CORE_ROAD_EXTENT.northZ), z: CORE_ROAD_EXTENT.northZ },
    ].forEach((point, i) => {
      if (i === 0) ctx.moveTo(this.#px(point.x), this.#pz(point.z));
      else ctx.lineTo(this.#px(point.x), this.#pz(point.z));
    });
    ctx.stroke();

    // Buildings.
    const zoneFill = {
      core: '#e0a458',
      outside: '#9fb3c8',
      'gap-filler': '#c0392b',
    } as const;
    for (const record of ALL_BUILDINGS) {
      ctx.fillStyle = zoneFill[record.zone];
      for (const polygon of record.footprint) {
        ctx.beginPath();
        for (const ring of [polygon.outer, ...polygon.holes]) {
          ring.forEach(([x, z], i) => {
            if (i === 0) ctx.moveTo(this.#px(x), this.#pz(z));
            else ctx.lineTo(this.#px(x), this.#pz(z));
          });
          ctx.closePath();
        }
        ctx.fill('evenodd');
      }
    }

    // Core boundary.
    ctx.strokeStyle = '#14181d';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(
      this.#px(CORE_BOUNDS.west),
      this.#pz(CORE_BOUNDS.north),
      (CORE_BOUNDS.east - CORE_BOUNDS.west) * this.#scale,
      (CORE_BOUNDS.south - CORE_BOUNDS.north) * this.#scale,
    );
    ctx.setLineDash([]);

    // Labels.
    ctx.fillStyle = '#14181d';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const avenue of AVENUES.filter((a) =>
      ['8th', '7th', '6th'].includes(a.label),
    )) {
      ctx.fillText(
        `${avenue.label} Ave`,
        this.#px(avenue.x),
        this.#pz(CORE_BOUNDS.south) + 13,
      );
    }
    ctx.textAlign = 'right';
    for (const street of CROSS_STREETS.filter(
      (s) => s.number >= 41 && s.number <= 48,
    )) {
      ctx.fillText(
        `${street.number}${street.number === 41 ? 'st' : street.number === 42 ? 'nd' : street.number === 43 ? 'rd' : 'th'}`,
        this.#px(CORE_BOUNDS.west) - 4,
        this.#pz(street.z) + 3,
      );
    }
    ctx.save();
    ctx.translate(this.#px(-38), this.#pz(-330));
    ctx.rotate(1.33);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a1f1f';
    ctx.fillText('Broadway', 0, 0);
    ctx.restore();

    // Player arrow (heading 0 = north = up).
    const px = this.#px(playerX);
    const pz = this.#pz(playerZ);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(headingRad);
    ctx.fillStyle = '#ffb320';
    ctx.strokeStyle = '#14181d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

customElements.define('brave-minimap', MinimapElement);
