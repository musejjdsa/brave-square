import * as THREE from 'three';
import { SceneComponent } from '../../core/SceneComponent.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * NYPD Times Square Substation, 1479 Broadway.
 * Modelling prompt: look up reference images of this real building
 * and model it as in real life. Edit only this file. Keep location
 * anchors (footprint x 12.08-21.09, z -76.26..-61.80).
 *
 * Researched form (2026-12-16): single-storey glass-and-steel kiosk
 * (1957 Times Square Information Center, NYPD since 1993, renovated
 * 2018), 9.0 x 14.5 m, roof 3.35 m. Deep overhanging canopy with
 * bright blue fascia; "NEW YORK POLICE DEPT" channel letters
 * (alternating royal-blue/white) on north and east roofline; NYPD
 * blade signs at NE/NW corners; north entrance with double doors and
 * shield emblem between warm-lit glass; east/west sides carry
 * Edward Meshekoff 1957 mosaic map murals (orange/blue tile) on the
 * southern portion and a white "WELCOME TO TIMES SQUARE... NYPD"
 * wall under a POLICE-lettered window band on the northern portion.
 */
export class NypdSubstation extends SceneComponent {
  readonly record: BuildingRecord;
  constructor(record: BuildingRecord, _options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    const ID = record.id;
    const outer = record.footprint[0]!.outer;
    const xs = outer.map((p) => p[0]);
    const zs = outer.map((p) => p[1]);
    const W = Math.min(...xs), E = Math.max(...xs);
    const N = Math.min(...zs), S = Math.max(...zs);
    const cx = (W + E) / 2, cz = (N + S) / 2;
    const width = E - W, depth = S - N, H = record.heightM;

    /* ---------- canvas textures (Node-guarded for export) ---------- */
    const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const rng = (seed: number) => {
      let s = seed >>> 0;
      return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };
    // Channel letters: blue initials, white rest, on pale backing.
    const signTex = canvas(2048, 256, (g) => {
      g.fillStyle = '#e8ecf0'; g.fillRect(0, 0, 2048, 256);
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(255,255,255,.5)');
      grad.addColorStop(1, 'rgba(120,140,160,.25)');
      g.fillStyle = grad; g.fillRect(0, 0, 2048, 256);
      g.textBaseline = 'middle';
      const words: [string, string][] = [
        ['N', '#1246c8'], ['EW ', '#f4f7fa'], ['Y', '#1246c8'], ['ORK ', '#f4f7fa'],
        ['P', '#1246c8'], ['OLICE ', '#f4f7fa'], ['D', '#1246c8'], ['EPT', '#f4f7fa'],
      ];
      g.font = '700 164px Arial, Helvetica, sans-serif';
      const total = words.reduce((a, [t]) => a + g.measureText(t).width, 0);
      let x = (2048 - total) / 2;
      for (const [t, col] of words) {
        g.fillStyle = 'rgba(20,40,80,.45)';
        g.fillText(t, x + 5, 140);
        g.fillStyle = col;
        g.fillText(t, x, 132);
        x += g.measureText(t).width;
      }
    });
    const welcomeTex = canvas(1536, 384, (g) => {
      g.fillStyle = '#f2f4f6'; g.fillRect(0, 0, 1536, 384);
      g.fillStyle = '#1450c8';
      g.font = '700 74px Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText('WELCOME TO TIMES SQUARE...', 768, 92);
      g.fillRect(40, 205, 300, 40); g.fillRect(1196, 205, 300, 40);
      g.font = '900 235px Arial, sans-serif';
      g.fillText('NYPD', 768, 352);
    });
    // Stylised Meshekoff mosaic map: orange rays, blue water, green land.
    const mosaicTex = canvas(768, 640, (g) => {
      const r = rng(1957);
      g.fillStyle = '#c46a3a'; g.fillRect(0, 0, 768, 640);
      const tones = ['#d07a44', '#b85c32', '#cd8452', '#a8542e', '#d9905c'];
      for (let i = 0; i < 26; i++) {
        g.fillStyle = tones[i % tones.length]!;
        g.beginPath();
        g.moveTo(300, 250);
        const a = (i / 26) * Math.PI * 2;
        g.lineTo(300 + Math.cos(a) * 900, 250 + Math.sin(a) * 900);
        g.lineTo(300 + Math.cos(a + 0.12) * 900, 250 + Math.sin(a + 0.12) * 900);
        g.fill();
      }
      const water = (pts: [number, number][], w: number) => {
        g.strokeStyle = '#274b73'; g.lineWidth = w; g.lineCap = 'round';
        g.beginPath(); g.moveTo(pts[0]![0], pts[0]![1]);
        for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
        g.stroke();
        g.strokeStyle = '#3a6494'; g.lineWidth = w * 0.55; g.stroke();
      };
      water([[430, 0], [400, 140], [450, 300], [410, 470], [470, 640]], 74); // Hudson-ish
      water([[620, 0], [580, 160], [640, 330], [600, 520], [660, 640]], 44); // East River
      water([[0, 520], [220, 470], [470, 560], [768, 500]], 60); // harbour
      water([[450, 300], [580, 260], [700, 300]], 26);
      g.fillStyle = '#3d6b46';
      for (let i = 0; i < 26; i++) {
        g.beginPath();
        g.ellipse(r() * 768, r() * 640, 14 + r() * 42, 9 + r() * 26, r() * 3, 0, 7);
        g.fill();
      }
      // compass plaque
      g.save(); g.translate(300, 250); g.rotate(Math.PI / 4);
      g.fillStyle = '#1d3557'; g.fillRect(-52, -52, 104, 104);
      g.strokeStyle = '#d9b45c'; g.lineWidth = 5; g.strokeRect(-52, -52, 104, 104);
      g.restore();
      g.fillStyle = '#d9b45c';
      g.beginPath(); g.arc(300, 250, 16, 0, 7); g.fill();
      // tile noise
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,230,200' : '40,20,10'},${0.05 + r() * 0.1})`;
        g.fillRect(r() * 768, r() * 640, 4, 4);
      }
    });
    const shieldTex = canvas(256, 320, (g) => {
      g.clearRect(0, 0, 256, 320);
      g.beginPath();
      g.moveTo(128, 8); g.lineTo(232, 44); g.lineTo(232, 150);
      g.quadraticCurveTo(232, 258, 128, 312);
      g.quadraticCurveTo(24, 258, 24, 150);
      g.lineTo(24, 44); g.closePath();
      g.fillStyle = '#16283f'; g.fill();
      g.lineWidth = 10; g.strokeStyle = '#c9a227'; g.stroke();
      g.fillStyle = '#c9a227';
      g.beginPath(); g.arc(128, 150, 52, 0, 7); g.fill();
      g.fillStyle = '#7a4a21';
      g.fillRect(96, 118, 64, 64);
      g.fillStyle = '#f4f7fa'; g.textAlign = 'center';
      g.font = '700 27px Arial, sans-serif';
      g.fillText('POLICE', 128, 62);
      g.font = '700 21px Arial, sans-serif';
      g.fillText('DEPARTMENT', 128, 88);
      g.fillText('CITY OF NEW YORK', 128, 248);
    });
    const bladeTex = canvas(256, 768, (g) => {
      g.fillStyle = '#f4f7fa'; g.fillRect(0, 0, 256, 768);
      g.fillStyle = '#1246c8'; g.textAlign = 'center';
      g.font = '900 170px Arial, sans-serif';
      'NYPD'.split('').forEach((ch, i) => g.fillText(ch, 128, 185 + i * 175));
    });
    const policeWinTex = canvas(1024, 256, (g) => {
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#9fb4c2'); grad.addColorStop(1, '#5d7484');
      g.fillStyle = grad; g.fillRect(0, 0, 1024, 256);
      g.fillStyle = 'rgba(240,246,250,.35)';
      for (let y = 8; y < 256; y += 14) g.fillRect(0, y, 1024, 4); // blinds
      g.fillStyle = '#1450c8'; g.textAlign = 'center';
      g.font = '900 118px Arial, sans-serif';
      g.fillText('— POLICE —', 512, 168);
    });
    const flagTex = canvas(256, 160, (g) => {
      for (let i = 0; i < 13; i++) {
        g.fillStyle = i % 2 ? '#f4f7fa' : '#b22234';
        g.fillRect(0, (i * 160) / 13, 256, 160 / 13 + 1);
      }
      g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 104, 86);
      g.fillStyle = '#fff';
      for (let rI = 0; rI < 5; rI++) for (let cI = 0; cI < 6; cI++) {
        g.beginPath(); g.arc(10 + cI * 17, 10 + rI * 17, 3.4, 0, 7); g.fill();
      }
    });

    /* ---------- materials ---------- */
    const std = (color: number, rough = 0.75, metal = 0.1, extra: object = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    const texMat = (t: THREE.Texture | null, color: number, rough = 0.6) =>
      new THREE.MeshStandardMaterial({
        color: t ? 0xffffff : color, map: t,
        roughness: rough, metalness: 0.08,
        emissive: 0xffffff, emissiveMap: t, emissiveIntensity: t ? 0.22 : 0,
      });
    const frame = std(0x8d979e, 0.45, 0.65);
    const darkFrame = std(0x4a545c, 0.5, 0.6);
    const blueFascia = std(0x0d4fd6, 0.35, 0.25, { emissive: 0x0a2f7a, emissiveIntensity: 0.35 });
    const palePanel = std(0xdfe5ea, 0.6, 0.2);
    const stone = std(0xb9bcb6, 0.9, 0);
    const roofMat = std(0x9aa0a4, 0.95, 0);
    const interior = std(0x3a3f45, 0.9, 0);
    const warmGlow = std(0xffd9a0, 0.9, 0, { emissive: 0xffbe78, emissiveIntensity: 0.85 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0xa8c4d4, roughness: 0.12, metalness: 0.4,
      transparent: true, opacity: 0.5, depthWrite: false,
      emissive: 0xffc98a, emissiveIntensity: 0.45,
    });
    const signMat = texMat(signTex, 0xe8ecf0, 0.4);
    const welcomeMat = texMat(welcomeTex, 0xf2f4f6);
    const mosaicMat = texMat(mosaicTex, 0xc46a3a, 0.85);
    const bladeMat = texMat(bladeTex, 0xf4f7fa, 0.4);
    const policeWinMat = texMat(policeWinTex, 0x7d96a8, 0.35);

    /* ---------- distinct part groups ----------
     * Each distinct piece is its own named group so it can be
     * positioned, handled, refined, and rendered alone
     * (?building=<id>&group=<part>). */
    const parts = new Map<string, THREE.Group>();
    let current: THREE.Group = this.group;
    const part = (name: string): THREE.Group => {
      let g = parts.get(name);
      if (!g) {
        g = new THREE.Group();
        g.name = `${ID}-${name}`;
        parts.set(name, g);
        this.group.add(g);
      }
      current = g;
      return g;
    };

    /* ---------- helpers ---------- */
    const box = (name: string, w: number, h: number, d: number,
      x: number, y: number, z: number, mat: THREE.Material, ry = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.name = `${ID}-${name}`;
      m.position.set(x, y, z);
      m.rotation.y = ry;
      current.add(m);
      return m;
    };
    const plane = (name: string, w: number, h: number,
      x: number, y: number, z: number, mat: THREE.Material, ry = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.name = `${ID}-${name}`;
      m.position.set(x, y, z);
      m.rotation.y = ry;
      current.add(m);
      return m;
    };

    /* ---------- plinth, core, piers ---------- */
    part('plinth-piers');
    box('plinth', width + 0.5, 0.18, depth + 0.5, cx, 0.09, cz, stone);
    part('core-shell');
    box('core', width - 1.6, H - 0.18, depth - 5.2, cx, 0.18 + (H - 0.18) / 2, cz + 1.1, interior);
    part('interior');
    box('interior-glow-north', width - 1.7, 2.6, 0.12, cx, 1.55, N + 3.62, warmGlow);
    box('interior-glow-south', width - 1.7, 2.6, 0.12, cx, 1.55, S - 1.36, warmGlow);
    part('plinth-piers');
    for (const [px, pz] of [[W + 0.18, N + 0.18], [E - 0.18, N + 0.18], [W + 0.18, S - 0.18], [E - 0.18, S - 0.18]] as const) {
      box('corner-pier', 0.36, H, 0.36, px, H / 2, pz, frame);
    }
    // interior counter + monitors (seen through glass)
    part('interior');
    box('counter', 4.6, 1.05, 0.7, cx, 0.7, N + 2.2, darkFrame);
    for (let i = -1; i <= 1; i++) {
      box('monitor', 0.85, 0.55, 0.06, cx + i * 1.5, 1.55, N + 2.2,
        std(0x9fd4ff, 0.3, 0.2, { emissive: 0x6db9ff, emissiveIntensity: 0.9 }));
    }

    /* ---------- north entrance front ---------- */
    part('north-front');
    const doorW = 2.0;
    box('north-header', width, 0.34, 0.16, cx, H - 0.17, N + 0.08, frame);
    box('north-sill', width, 0.22, 0.16, cx, 0.29, N + 0.08, frame);
    for (const sideSign of [-1, 1]) {
      const gx = cx + sideSign * (doorW / 2 + (width - doorW) / 4);
      const gw = (width - doorW) / 2 - 0.3;
      plane(`north-glass-${sideSign < 0 ? 'west' : 'east'}`, gw, 2.55, gx, 1.68, N - 0.02, glass, Math.PI);
      box('north-mullion', 0.1, 2.75, 0.12, gx, 1.68, N + 0.02, darkFrame);
      box('north-mullion-h', gw, 0.09, 0.12, gx, 2.5, N + 0.02, darkFrame);
    }
    // recessed double doors + shield
    box('door-recess', doorW + 0.5, 2.95, 0.14, cx, 1.65, N + 0.3, palePanel);
    for (const sideSign of [-1, 1]) {
      box('door', doorW / 2 - 0.04, 2.3, 0.09, cx + sideSign * doorW / 4, 1.33, N + 0.18, std(0xaeb8bf, 0.45, 0.55));
      plane('door-glass', 0.62, 1.25, cx + sideSign * doorW / 4, 1.72, N + 0.09, glass, Math.PI);
      box('door-handle', 0.05, 0.62, 0.06, cx + sideSign * 0.13, 1.25, N + 0.1, darkFrame);
    }
    const shieldMat = new THREE.MeshStandardMaterial({
      map: shieldTex, transparent: true, roughness: 0.4,
      emissive: 0xffffff, emissiveMap: shieldTex, emissiveIntensity: 0.18,
    });
    plane('shield', 0.88, 1.1, cx, 2.62, N + 0.10, shieldMat, Math.PI);
    // flag inside west window
    box('flag-pole', 0.045, 2.5, 0.045, W + 1.15, 1.45, N + 0.22, darkFrame);
    plane('flag', 1.15, 0.72, W + 1.75, 2.28, N + 0.22, texMat(flagTex, 0xb22234), Math.PI);

    /* ---------- east / west sides: mosaic + welcome ---------- */
    const mosaicLen = 6.4; // southern portion
    const welcomeLen = depth - mosaicLen - 0.36;
    for (const side of ['east', 'west'] as const) {
      part(`${side}-wall`);
      const x = side === 'east' ? E : W;
      const out = side === 'east' ? 1 : -1;
      const ry = side === 'east' ? Math.PI / 2 : -Math.PI / 2;
      const mosaicZ = S - mosaicLen / 2;
      const welcomeZ = N + 0.18 + welcomeLen / 2;
      box(`${side}-mosaic-back`, 0.14, H - 0.3, mosaicLen, x - out * 0.02, (H - 0.3) / 2 + 0.15, mosaicZ, stone);
      plane(`${side}-mosaic`, mosaicLen - 0.15, H - 0.45, x + out * 0.09, (H - 0.45) / 2 + 0.18, mosaicZ, mosaicMat, ry);
      box(`${side}-welcome-back`, 0.14, 1.78, welcomeLen, x - out * 0.02, 1.07, welcomeZ, palePanel);
      plane(`${side}-welcome`, welcomeLen - 0.1, 1.72, x + out * 0.09, 1.07, welcomeZ, welcomeMat, ry);
      plane(`${side}-police-windows`, welcomeLen - 0.1, 1.05, x + out * 0.06, 2.62, welcomeZ, policeWinMat, ry);
      for (let i = 0; i <= 4; i++) {
        box(`${side}-window-mullion`, 0.1, 1.12, 0.1, x + out * 0.09, 2.62,
          N + 0.18 + (welcomeLen * i) / 4, darkFrame);
      }
      box(`${side}-band-rail`, 0.12, 0.1, welcomeLen, x + out * 0.04, 2.02, welcomeZ, frame);
    }

    /* ---------- south end glazing ---------- */
    part('south-front');
    box('south-header', width, 0.34, 0.16, cx, H - 0.17, S - 0.08, frame);
    for (let i = 0; i < 3; i++) {
      const gx = W + (width * (i + 0.5)) / 4;
      plane('south-glass', width / 4 - 0.24, 2.55, gx, 1.68, S + 0.02, glass, 0);
    }
    for (let i = 0; i <= 4; i++) {
      box('south-mullion', 0.1, 2.75, 0.12, W + (width * i) / 4, 1.68, S - 0.02, darkFrame);
    }
    plane('south-police', 3.4, 0.85, cx - 1.1, 2.62, S + 0.07, policeWinMat, 0);
    box('south-service-door', 1.05, 2.2, 0.1, W + (width * 3.5) / 4, 1.28, S + 0.01, frame);
    plane('south-door-glass', 0.6, 0.9, W + (width * 3.5) / 4, 1.75, S + 0.09, glass, 0);
    box('south-door-handle', 0.05, 0.5, 0.06, W + (width * 3.5) / 4 - 0.38, 1.2, S + 0.09, darkFrame);

    /* ---------- canopy, fascia, soffit ---------- */
    part('canopy');
    const canopyY = H + 0.14;
    box('canopy', width + 1.8, 0.3, depth + 1.8, cx, canopyY, cz, palePanel);
    box('canopy-soffit', width + 1.72, 0.05, depth + 1.72, cx, canopyY - 0.17, cz, std(0xe9edf0, 0.8, 0.05));
    // blue fascia band around canopy edge
    box('fascia-north', width + 1.84, 0.42, 0.1, cx, canopyY, N - 0.92, blueFascia);
    box('fascia-south', width + 1.84, 0.42, 0.1, cx, canopyY, S + 0.92, blueFascia);
    box('fascia-east', 0.1, 0.42, depth + 1.84, E + 0.92, canopyY, cz, blueFascia);
    box('fascia-west', 0.1, 0.42, depth + 1.84, W - 0.92, canopyY, cz, blueFascia);
    // soffit downlights + corner cameras
    const lampMat = std(0xfff2d8, 0.4, 0, { emissive: 0xffe2b0, emissiveIntensity: 1.4 });
    for (let i = 0; i < 5; i++) {
      const lx = W + (width * i) / 4;
      for (const lz of [N - 0.5, S + 0.5]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 12), lampMat);
        lamp.name = `${ID}-downlight`;
        lamp.position.set(lx, canopyY - 0.24, lz);
        current.add(lamp);
      }
    }
    for (const [px, pz] of [[W - 0.55, N - 0.55], [E + 0.55, N - 0.55], [W - 0.55, S + 0.55], [E + 0.55, S + 0.55]] as const) {
      box('camera-mount', 0.09, 0.22, 0.09, px, canopyY - 0.28, pz, darkFrame);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        std(0x22282e, 0.25, 0.4),
      );
      dome.name = `${ID}-camera-dome`;
      dome.rotation.x = Math.PI;
      dome.position.set(px, canopyY - 0.42, pz);
      current.add(dome);
    }

    /* ---------- roof ---------- */
    part('roof-plant');
    box('roof', width - 0.3, 0.12, depth - 0.3, cx, canopyY + 0.19, cz, roofMat);
    box('hvac-1', 2.2, 0.75, 1.5, cx - 1.8, canopyY + 0.64, cz + 2.6, palePanel);
    box('hvac-2', 1.6, 0.6, 1.2, cx + 2.0, canopyY + 0.56, cz - 3.4, palePanel);
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.7, 12), frame);
    vent.name = `${ID}-roof-vent`;
    vent.position.set(cx + 2.6, canopyY + 0.6, cz + 3.8);
    current.add(vent);
    box('antenna-mast', 0.06, 1.7, 0.06, W + 1.0, canopyY + 1.05, S - 1.0, darkFrame);
    // roof seams + parapet cap + skylight
    for (let i = 1; i < 5; i++) {
      box('roof-seam', width - 0.4, 0.03, 0.07, cx, canopyY + 0.26, N + (depth * i) / 5, darkFrame);
    }
    box('skylight', 2.4, 0.22, 1.6, cx + 0.6, canopyY + 0.36, cz + 0.4, glass);
    box('skylight-frame', 2.55, 0.1, 1.75, cx + 0.6, canopyY + 0.27, cz + 0.4, frame);

    /* ---------- channel-letter signs (north + east) ---------- */
    part('channel-signs');
    const signH = 1.12, signY = canopyY + 0.15 + signH / 2;
    box('sign-back-north', width + 0.5, signH, 0.16, cx, signY, N - 0.78, palePanel);
    plane('sign-north', width + 0.44, signH - 0.06, cx, signY, N - 0.90, signMat, Math.PI);
    box('sign-back-east', 0.16, signH, depth - 2.4, E + 0.78, signY, cz + 0.3, palePanel);
    plane('sign-east', depth - 2.5, signH - 0.06, E + 0.90, signY, cz + 0.3, signMat, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      box('sign-back-seam-east', 0.04, signH - 0.1, 0.06, E + 0.69, signY, N + 2.4 + i * 2.0, frame);
      box('sign-back-seam-north', 0.06, signH - 0.1, 0.04, W + 1.2 + i * 1.4, signY, N - 0.69, frame);
    }
    for (let i = 0; i < 4; i++) {
      box('sign-strut-north', 0.08, 0.5, 0.08, W + 1 + i * 2.4, canopyY + 0.32, N - 0.68, darkFrame);
      box('sign-strut-east', 0.08, 0.5, 0.08, E + 0.68, canopyY + 0.32, N + 2.6 + i * 3.0, darkFrame);
    }

    /* ---------- NYPD blade signs at NE / NW corners ---------- */
    part('blade-signs');
    for (const side of ['east', 'west'] as const) {
      const bx = side === 'east' ? E + 0.55 : W - 0.55;
      box(`blade-${side}`, 0.16, 2.25, 1.0, bx, canopyY + 1.18, N - 0.55, blueFascia);
      plane(`blade-${side}-face-a`, 0.92, 2.0, bx + 0.12, canopyY + 1.3, N - 0.55, bladeMat, Math.PI / 2);
      plane(`blade-${side}-face-b`, 0.92, 2.0, bx - 0.12, canopyY + 1.3, N - 0.55, bladeMat, -Math.PI / 2);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.5, 4), blueFascia);
      tip.name = `${ID}-blade-${side}-tip`;
      tip.rotation.x = Math.PI;
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(0.36, 1, 1);
      tip.position.set(bx, canopyY - 0.46, N - 0.55);
      current.add(tip);
      box(`blade-${side}-arm`, 0.09, 0.09, 0.55, bx, canopyY + 2.2, N - 0.32, darkFrame);
    }
  }
}
