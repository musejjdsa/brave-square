import * as THREE from 'three';
import { ExtrudedBuilding } from '../ExtrudedBuilding.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * One Times Square (1475 Broadway), refined per
 * docs/building-refinement.md. The tower is essentially a sign
 * stack: LED panels wrap the south (42nd), west (7th) and diagonal
 * (Broadway) faces, with the New Year's Eve ball mast above the
 * recorded 102.72 m roof. Panel faces are flat colours (no ad
 * creative); the only text is the building name.
 */
export class OneTimesSquare extends ExtrudedBuilding {
  constructor(record: BuildingRecord, options: { edges?: boolean } = {}) {
    super(record, options);

    const panel = (
      name: string,
      from: [number, number],
      to: [number, number],
      y0: number,
      y1: number,
      color: number,
      offset = 0.35,
    ): void => {
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      // Outward normal (away from footprint centroid ~[22,-38]).
      let nx = dz / length;
      let nz = -dx / length;
      const mx = (from[0] + to[0]) / 2;
      const mz = (from[1] + to[1]) / 2;
      if ((mx - 22) * nx + (mz + 38) * nz < 0) { nx = -nx; nz = -nz; }
      // Screen face: dark frame + soft vertical gradient (canvas in
      // browser, flat colour in Node exports).
      let material: THREE.Material = new THREE.MeshLambertMaterial({
        color, emissive: color, emissiveIntensity: 0.25,
      });
      if (typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const g = c.getContext('2d')!;
        const hex = `#${color.toString(16).padStart(6, '0')}`;
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, hex); grad.addColorStop(1, '#101418');
        g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = '#0b0e11'; g.lineWidth = 14; g.strokeRect(0, 0, 256, 256);
        material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
      }
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, y1 - y0, 0.5), material);
      mesh.name = name;
      mesh.position.set(mx + nx * offset, (y0 + y1) / 2, mz + nz * offset);
      mesh.rotation.y = Math.atan2(-dz, dx);
      this.group.add(mesh);
    };

    const south: [[number, number], [number, number]] = [[14.07, -14.67], [33.15, -14.48]];
    const west: [[number, number], [number, number]] = [[14.24, -32.27], [15.3, -57.26]];
    const diagonal: [[number, number], [number, number]] = [[33.15, -14.48], [21.98, -57.2]];
    const tiers: [number, number, number][] = [
      [5, 20, 0x274b73], [21, 37, 0x7a2e35], [38, 54, 0x2e6b5e],
      [55, 71, 0x8a6d2f], [72, 88, 0x3d3d8a],
    ];
    tiers.forEach(([y0, y1, color], i) => {
      panel(`bin-1022581-sign-south-${i + 1}`, south[0], south[1], y0, y1, color);
      panel(`bin-1022581-sign-west-${i + 1}`, west[0], west[1], y0, y1, color);
      panel(`bin-1022581-sign-broadway-${i + 1}`, diagonal[0], diagonal[1], y0, y1, color);
    });

    // Name sign near the crown, south face.
    // Canvas texture in the browser; plain face in Node exports.
    const canvas = typeof document === 'undefined'
      ? null
      : document.createElement('canvas');
    if (canvas) { canvas.width = 1024; canvas.height = 128; }
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, 1024, 128);
      ctx.fillStyle = '#f5f2e8';
      ctx.font = '700 72px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('ONE TIMES SQUARE', 512, 68);
    }
    const nameSign = new THREE.Mesh(
      new THREE.BoxGeometry(18.6, 4.5, 0.5),
      canvas ? new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }) : new THREE.MeshBasicMaterial({ color: 0x101418 }),
    );
    nameSign.name = 'bin-1022581-sign-name';
    nameSign.position.set(23.6, 94, -14.1);
    this.group.add(nameSign);

    // 19th-floor viewing deck slab, cantilevered south.
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.6, 3),
      new THREE.MeshLambertMaterial({ color: 0x555b60 }),
    );
    deck.name = 'bin-1022581-deck';
    deck.position.set(23.6, 84, -13.2);
    this.group.add(deck);

    // Ball-drop mast + ball above the roof.
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 18, 8),
      new THREE.MeshLambertMaterial({ color: 0x3a3f44 }),
    );
    mast.name = 'bin-1022581-mast';
    mast.position.set(22, record.heightM + 9, -38);
    this.group.add(mast);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 24, 16),
      new THREE.MeshLambertMaterial({ color: 0xd8d3c3, emissive: 0x8a8474, emissiveIntensity: 0.4 }),
    );
    ball.name = 'bin-1022581-ball';
    ball.position.set(22, record.heightM + 15, -38);
    this.group.add(ball);
  }
}
