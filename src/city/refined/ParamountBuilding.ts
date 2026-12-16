import * as THREE from 'three';
import { SceneComponent } from '../../core/SceneComponent.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * Paramount Building, 1501 Broadway (Rapp & Rapp, 1926-27; landmark).
 * Modelling prompt: look up reference images of this real building
 * and model it as in real life. Edit only this file. Review ground
 * floor up, one side at a time, then each higher band.
 *
 * Researched form: 33-storey Broadway tower (~5 bays deep) plus a
 * lower rear theatre wing (12 storeys on W 43rd, 9 on W 44th, NW bay
 * 14). Five-storey limestone base: storefronts, three-storey
 * tripartite iron bays between rusticated piers, cartouche storey.
 * Buff brick above; paired sash windows between wide piers; six
 * setbacks two storeys apart above the 18th with paneled parapets
 * and obelisk finials. Clock tower two bays deep near Broadway,
 * oversized consoles flanking, ~25 ft limestone clocks with twelve
 * star discs (side clocks dark metal, a storey lower), wave frieze,
 * copper pedestal and 19 ft glass globe. Theatre arch near the
 * south end of the Broadway front, bulb Paramount script above,
 * Hard Rock marquee below, neon guitar at the 43rd corner.
 * Storefronts S->N: Rock Shop, Hard Rock Cafe, Taco Bell Cantina,
 * old Broadway entrance, Bubba Gump, Raising Cane's.
 */
const GROUND = 5.0;
const FLOOR = 3.34;
const CORNER = 1.2;
const OPEN = 3.1;
const PIER = 1.15;
const MODULE = OPEN + PIER;
const WIN_W = 1.3;
const WIN_H = 2.05;
const PAIR = 1.8;
const TIERS = [
  { top: 19, inset: 0 }, { top: 21, inset: 2.1 }, { top: 23, inset: 4.25 },
  { top: 25, inset: 6.35 }, { top: 27, inset: 8.5 }, { top: 29, inset: 10.6 },
] as const;
const storyY = (n: number) => (n <= 1 ? 0 : GROUND + (n - 2) * FLOOR);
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

type Rect = { x0: number; x1: number; z0: number; z1: number };
type Side = { cx: number; cz: number; nx: number; nz: number; yaw: number; length: number };
const sidesOf = (r: Rect): Record<'east' | 'south' | 'west' | 'north', Side> => ({
  east: { cx: r.x1, cz: (r.z0 + r.z1) / 2, nx: 1, nz: 0, yaw: Math.PI / 2, length: r.z1 - r.z0 },
  south: { cx: (r.x0 + r.x1) / 2, cz: r.z1, nx: 0, nz: 1, yaw: 0, length: r.x1 - r.x0 },
  west: { cx: r.x0, cz: (r.z0 + r.z1) / 2, nx: -1, nz: 0, yaw: -Math.PI / 2, length: r.z1 - r.z0 },
  north: { cx: (r.x0 + r.x1) / 2, cz: r.z0, nx: 0, nz: -1, yaw: Math.PI, length: r.x1 - r.x0 },
});
const place = (s: Side, lat: number, y: number, out: number) => ({
  x: s.cx + Math.cos(s.yaw) * lat + s.nx * out,
  y,
  z: s.cz - Math.sin(s.yaw) * lat + s.nz * out,
});

export class ParamountBuilding extends SceneComponent {
  readonly record: BuildingRecord;
  constructor(record: BuildingRecord, _options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    const outer = record.footprint[0]!.outer;
    const xs = outer.map((p) => p[0]);
    const zs = outer.map((p) => p[1]);
    const lot: Rect = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    const E = lot.x1, W = lot.x0, N = lot.z0, S = lot.z1;
    const midZ = (N + S) / 2;
    const towerBack = E - (2 * CORNER + 5 * MODULE - PIER);
    const baseTop = storyY(6);
    const random = rng(1501);
    const ID = 'bin-1024706';

    /* ---------- canvas texture library ---------- */
    const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const repeat = (t: THREE.Texture | null) => {
      if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const brickTex = repeat(canvas(256, 256, (g) => {
      const r = rng(17);
      g.fillStyle = '#ecdcba'; g.fillRect(0, 0, 256, 256);
      const tones = ['#e2d0aa', '#dbc39c', '#e8d6b2', '#d8c096', '#e4d2ac', '#dec69e'];
      for (let y = 0; y < 256; y += 6) {
        const off = (y / 6) % 2 ? 7 : 0;
        for (let x = -off; x < 256; x += 14) {
          g.fillStyle = tones[Math.floor(r() * tones.length)]!;
          g.fillRect(x, y, 13, 5);
        }
      }
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(255,255,255,.06)');
      grad.addColorStop(1, 'rgba(90,74,48,.08)');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    }));
    const limestoneTex = repeat(canvas(256, 256, (g) => {
      const r = rng(5);
      g.fillStyle = '#ddd4c2'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        let x = -Math.floor(r() * 40);
        while (x < 256) {
          const w = 50 + Math.floor(r() * 50);
          const tone = 212 + Math.floor(r() * 14);
          g.fillStyle = `rgb(${tone + 10},${tone + 3},${tone - 12})`;
          g.fillRect(x + 1, y + 1, w - 2, 30);
          x += w;
        }
        g.fillStyle = '#c2b6a0'; g.fillRect(0, y + 31, 256, 1);
      }
    }));
    const rusticTex = canvas(64, 512, (g) => {
      g.fillStyle = '#e0d7c5'; g.fillRect(0, 0, 64, 512);
      for (let i = 0; i < 30; i++) {
        const y = Math.round((i * 512) / 30);
        g.fillStyle = '#f0e8d8'; g.fillRect(0, y + 2, 64, 2);
        g.fillStyle = '#a29885'; g.fillRect(0, y, 64, 2);
      }
      g.fillStyle = '#ccc1ae'; g.fillRect(0, 0, 3, 512); g.fillRect(61, 0, 3, 512);
    });
    const sashTex = (lit: boolean) => canvas(64, 128, (g) => {
      g.fillStyle = '#e6ddcb'; g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#4a463c'; g.fillRect(4, 4, 56, 120);
      for (const [top, bottom] of [[8, 62], [68, 120]] as const) {
        const grad = g.createLinearGradient(0, top, 64, bottom);
        if (lit) { grad.addColorStop(0, '#f7e2b0'); grad.addColorStop(1, '#c99c5c'); }
        else { grad.addColorStop(0, '#c4dcea'); grad.addColorStop(0.45, '#7fa6bd'); grad.addColorStop(1, '#527a94'); }
        g.fillStyle = grad; g.fillRect(8, top, 48, bottom - top);
      }
      if (!lit) {
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.beginPath(); g.moveTo(8, 34); g.lineTo(32, 8); g.lineTo(46, 8); g.lineTo(8, 50); g.fill();
      }
      g.fillStyle = '#5c584c'; g.fillRect(4, 62, 56, 6);
    });
    const tripartiteTex = canvas(128, 128, (g) => {
      g.fillStyle = '#332f26'; g.fillRect(0, 0, 128, 128);
      const grad = g.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, '#b8d2e2'); grad.addColorStop(0.5, '#6d92ab'); grad.addColorStop(1, '#466a84');
      g.fillStyle = grad;
      for (const [x, w] of [[5, 34], [45, 38], [89, 34]] as const) {
        g.fillRect(x, 26, w, 97); g.fillRect(x, 5, w, 16);
      }
      g.fillStyle = 'rgba(255,240,200,.25)'; g.fillRect(5, 60, 118, 26);
    });
    const spandrelTex = canvas(256, 64, (g) => {
      g.fillStyle = '#453b2c'; g.fillRect(0, 0, 256, 64);
      g.strokeStyle = '#7d6c4e'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 56);
      for (const cx of [48, 128, 208]) {
        g.fillStyle = '#8a795a'; g.beginPath(); g.arc(cx, 32, 14, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4a4033'; g.beginPath(); g.arc(cx, 32, 7, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = '#8a795a'; g.lineWidth = 4;
      for (const [a, b] of [[64, 112], [144, 192]] as const) {
        g.beginPath(); g.moveTo(a, 22); g.quadraticCurveTo((a + b) / 2, 52, b, 22); g.stroke();
      }
    });
    const shopTex = (seed: number) => canvas(256, 128, (g) => {
      const r = rng(seed);
      const grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, '#f4e0b8'); grad.addColorStop(0.55, '#d2a96e'); grad.addColorStop(1, '#7a5836');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = ['#8a3b2e', '#2f4a66', '#e8e2d2', '#4a3a2b', '#b8862f'][Math.floor(r() * 5)]!;
        g.fillRect(r() * 240, 46 + r() * 54, 8 + r() * 24, 12 + r() * 30);
      }
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.beginPath(); g.moveTo(30, 0); g.lineTo(84, 0); g.lineTo(20, 128); g.lineTo(0, 128); g.lineTo(0, 60); g.fill();
      g.fillStyle = '#2b251d';
      for (let x = 0; x <= 256; x += 42) g.fillRect(x, 0, 4, 128);
    });
    const waveTex = repeat(canvas(256, 64, (g) => {
      g.fillStyle = '#dcd2be'; g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#b8ab94'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
      g.strokeStyle = '#a2947e'; g.lineWidth = 6;
      for (let x = 0; x < 256; x += 64) {
        g.beginPath(); g.moveTo(x, 50);
        g.bezierCurveTo(x + 24, 50, x + 40, 46, x + 40, 30);
        g.arc(x + 30, 30, 10, 0, Math.PI * 1.6, true);
        g.moveTo(x + 40, 30);
        g.bezierCurveTo(x + 44, 46, x + 56, 50, x + 64, 50);
        g.stroke();
      }
    }));
    const ornamentTex = repeat(canvas(128, 128, (g) => {
      g.fillStyle = '#d6ccb8'; g.fillRect(0, 0, 128, 128);
      const relief = (x: number, y: number, r: number) => {
        const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
        grad.addColorStop(0, '#f4ecd c'.replace(' ', '')); grad.addColorStop(1, '#948872');
        g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      };
      relief(32, 32, 20); relief(96, 96, 20);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        relief(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 6);
        relief(96 + Math.cos(a) * 13, 96 + Math.sin(a) * 13, 6);
      }
      g.strokeStyle = '#a2947e'; g.lineWidth = 5;
      g.beginPath();
      g.moveTo(64, 0); g.bezierCurveTo(100, 20, 70, 50, 110, 64);
      g.moveTo(0, 64); g.bezierCurveTo(40, 80, 18, 110, 64, 128);
      g.stroke();
    }));
    const starTex = canvas(128, 128, (g) => {
      g.fillStyle = '#3a3d3c'; g.beginPath(); g.arc(64, 64, 63, 0, Math.PI * 2); g.fill();
      const grad = g.createRadialGradient(54, 50, 4, 64, 64, 58);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#dde4e0');
      g.fillStyle = grad; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1e2733'; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 17 : 42;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r);
      }
      g.closePath(); g.fill();
    });
    const clockFieldTex = canvas(512, 512, (g) => {
      g.fillStyle = '#d9cfba'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = '#ac9f88'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 492);
      g.strokeStyle = '#a2947e'; g.lineWidth = 7;
      for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [512, 0, -1, 1], [0, 512, 1, -1], [512, 512, -1, -1]] as const) {
        g.beginPath();
        g.moveTo(cx + sx * 30, cy + sy * 110);
        g.bezierCurveTo(cx + sx * 30, cy + sy * 40, cx + sx * 60, cy + sy * 30, cx + sx * 110, cy + sy * 30);
        g.stroke();
        g.beginPath(); g.arc(cx + sx * 58, cy + sy * 58, 16, 0, Math.PI * 2); g.stroke();
      }
      const grad = g.createRadialGradient(240, 230, 20, 256, 256, 236);
      grad.addColorStop(0, '#e2e6da'); grad.addColorStop(1, '#c3c9ba');
      g.fillStyle = grad; g.beginPath(); g.arc(256, 256, 232, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#9a9b8c'; g.lineWidth = 4;
      g.beginPath(); g.arc(256, 256, 150, 0, Math.PI * 2); g.stroke();
    });
    const globeTex = canvas(512, 256, (g) => {
      g.fillStyle = '#4f6b5f'; g.fillRect(0, 0, 512, 256);
      const cw = 512 / 10, ch = 256 / 9;
      for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) {
        const x = i * cw + 3, y = j * ch + 3;
        const grad = g.createLinearGradient(x, y, x + cw, y + ch);
        grad.addColorStop(0, '#6d8a7d'); grad.addColorStop(0.5, '#33473f'); grad.addColorStop(1, '#24352f');
        g.fillStyle = grad; g.fillRect(x, y, cw - 6, ch - 6);
      }
    });

    /* ---------- materials ---------- */
    const std = (opts: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(opts);
    const brick = std({ map: brickTex ?? null, emissive: 0xffffff, emissiveMap: brickTex ?? null, emissiveIntensity: 0.66, color: brickTex ? 0xffffff : 0xc9b28b, roughness: 0.92 });
    const commonBrick = std({ map: brickTex ?? null, emissive: 0xffffff, emissiveMap: brickTex ?? null, emissiveIntensity: 0.52, color: 0xe8dcc2, roughness: 0.95 });
    const limestone = std({ map: limestoneTex ?? null, emissive: 0xffffff, emissiveMap: limestoneTex ?? null, emissiveIntensity: 0.58, color: limestoneTex ? 0xf7f2e8 : 0xd9d0be, roughness: 0.86 });
    const rustic = std({ map: rusticTex ?? null, emissive: 0xffffff, emissiveMap: rusticTex ?? null, emissiveIntensity: 0.48, color: rusticTex ? 0xffffff : 0xdcd3c1, roughness: 0.85 });
    const trim = std({ color: 0xefe4cc, emissive: 0x9a8a68, emissiveIntensity: 0.42, roughness: 0.8 });
    const pierStone = std({ color: 0xf2e6c8, emissive: 0x9a8a68, emissiveIntensity: 0.46, roughness: 0.88 });
    const roofMat = std({ color: 0x7d786e, roughness: 0.95 });
    const bronze = std({ color: 0x55452e, roughness: 0.42, metalness: 0.6 });
    const darkBronze = std({ color: 0x2e2820, roughness: 0.5, metalness: 0.5 });
    const copper = std({ color: 0x5f9a84, roughness: 0.5, metalness: 0.4 });
    const sashDayTex = sashTex(false);
    const sash = std({ map: sashDayTex ?? null, emissive: 0xffffff, emissiveMap: sashDayTex ?? null, emissiveIntensity: 0.38, color: 0xffffff, roughness: 0.3, metalness: 0.25 });
    const sashLitTex = sashTex(true);
    const sashLit = std({ map: sashLitTex ?? null, emissive: 0xffffff, emissiveMap: sashLitTex ?? null, emissiveIntensity: 0.5, roughness: 0.4 });
    const tripartite = std({ map: tripartiteTex ?? null, emissive: 0xffffff, emissiveMap: tripartiteTex ?? null, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.3 });
    const spandrel = std({ map: spandrelTex ?? null, roughness: 0.5, metalness: 0.45 });
    const wave = std({ map: waveTex ?? null, roughness: 0.85 });
    const ornament = std({ map: ornamentTex ?? null, roughness: 0.8 });

    /* ---------- batched instancing ---------- */
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitPlane = new THREE.PlaneGeometry(1, 1);
    const pose = new THREE.Object3D();
    class Batch {
      mats: THREE.Matrix4[] = [];
      mat: THREE.Material;
      geo: THREE.BufferGeometry;
      constructor(mat: THREE.Material, geo: THREE.BufferGeometry = unitBox) { this.mat = mat; this.geo = geo; }
      at(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
        pose.position.set(x, y, z); pose.rotation.set(0, yaw, 0); pose.scale.set(w, h, d);
        pose.updateMatrix(); this.mats.push(pose.matrix.clone());
      }
      on(side: Side, lat: number, y: number, w: number, h: number, d: number, out: number) {
        const p = place(side, lat, y, out);
        this.at(p.x, p.y, p.z, w, h, d, side.yaw);
      }
      finish(name: string) {
        if (!this.mats.length) return;
        const mesh = new THREE.InstancedMesh(this.geo, this.mat, this.mats.length);
        mesh.name = name;
        this.mats.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    }
    const group = this.group;
    const windows = new Batch(sash, unitPlane);
    const litWindows = new Batch(sashLit, unitPlane);
    const sills = new Batch(trim);
    const piers = new Batch(pierStone);
    const stoneBatch = new Batch(trim);
    const basePiers = new Batch(rustic);
    const baseGlass = new Batch(tripartite, unitPlane);
    const spandrels = new Batch(spandrel, unitPlane);
    const metal = new Batch(bronze);
    const darkBatch = new Batch(darkBronze);
    const roofs = new Batch(roofMat);
    const finialGeo = new THREE.CylinderGeometry(0.2 * Math.SQRT2, 0.38 * Math.SQRT2, 1, 4, 1);
    finialGeo.rotateY(Math.PI / 4); finialGeo.translate(0, 0.5, 0);
    const finials = new Batch(trim, finialGeo);
    const cartouches = new Batch(trim, new THREE.CylinderGeometry(0.5, 0.5, 1, 20).rotateX(Math.PI / 2));

    const mesh = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material,
      x: number, y: number, z: number, yaw = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.name = name; m.position.set(x, y, z); m.rotation.y = yaw;
      group.add(m); return m;
    };
    const box = (name: string, w: number, h: number, d: number,
      x: number, y: number, z: number, mat: THREE.Material, yaw = 0) =>
      mesh(name, new THREE.BoxGeometry(w, h, d), mat, x, y, z, yaw);
    // Wall plane with metre-tiled UVs, continuous along the facade.
    const wallPlane = (name: string, side: Side, mat: THREE.Material,
      lat: number, width: number, bottom: number, height: number, out: number, tile = 4) => {
      if (width <= 0.01 || height <= 0.01) return;
      const geo = new THREE.PlaneGeometry(width, height);
      const uv = geo.attributes.uv!;
      const u0 = (lat - width / 2) / tile, v0 = bottom / tile;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (width / tile), v0 + uv.getY(i) * (height / tile));
      }
      const p = place(side, lat, bottom + height / 2, out);
      mesh(name, geo, mat, p.x, p.y, p.z, side.yaw);
    };
    const planeOn = (name: string, side: Side, mat: THREE.Material,
      lat: number, y: number, w: number, h: number, out: number) => {
      const p = place(side, lat, y, out);
      return mesh(name, new THREE.PlaneGeometry(w, h), mat, p.x, p.y, p.z, side.yaw);
    };
    const slab = (name: string, r: Rect, y: number, mat: THREE.Material) => {
      const m = mesh(name, new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), mat,
        (r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2);
      m.rotation.x = -Math.PI / 2;
      return m;
    };

    const addWindow = (side: Side, lat: number, story: number, out = 0.02) => {
      const y = storyY(story) + 0.85 + WIN_H / 2;
      (random() < 0.07 ? litWindows : windows).on(side, lat, y, WIN_W, WIN_H, 1, out);
      sills.on(side, lat, y - WIN_H / 2 - 0.09, WIN_W + 0.24, 0.16, 0.3, out + 0.02);
      stoneBatch.on(side, lat, y + WIN_H / 2 + 0.14, WIN_W + 0.24, 0.24, 0.22, out);
    };
    // Paired windows + wide piers along a facade run between lat bounds.
    const bayRun = (side: Side, from: number, to: number, storyFrom: number, storyTo: number,
      pierBottom: number, pierTop: number) => {
      const count = Math.max(1, Math.round((to - from) / MODULE));
      const step = (to - from) / count;
      for (let i = 0; i < count; i++) {
        const c = from + step * (i + 0.5);
        for (let story = storyFrom; story < storyTo; story++) {
          addWindow(side, c - PAIR / 2, story);
          addWindow(side, c + PAIR / 2, story);
        }
        if (i > 0) piers.on(side, from + step * i, (pierBottom + pierTop) / 2,
          PIER, pierTop - pierBottom, 0.34, 0.05);
      }
      piers.on(side, from + CORNER / 2, (pierBottom + pierTop) / 2, CORNER, pierTop - pierBottom, 0.4, 0.06);
      piers.on(side, to - CORNER / 2, (pierBottom + pierTop) / 2, CORNER, pierTop - pierBottom, 0.4, 0.06);
    };

    /* ---------- tower tiers ---------- */
    const tierRects: Rect[] = TIERS.map(({ inset }) => ({
      x0: towerBack, x1: E - inset, z0: N + inset, z1: S - inset,
    }));
    TIERS.forEach((tier, i) => {
      const r = tierRects[i]!;
      const bottom = i === 0 ? baseTop : storyY(TIERS[i - 1]!.top);
      const top = storyY(tier.top);
      const f = sidesOf(r);
      const storyFrom = i === 0 ? 6 : TIERS[i - 1]!.top;
      // Solid core so no see-through gaps at setbacks.
      box(`${ID}-tier-${tier.top}-core`, r.x1 - r.x0 - 0.3, top - bottom, r.z1 - r.z0 - 0.3,
        (r.x0 + r.x1) / 2, (bottom + top) / 2, (r.z0 + r.z1) / 2, commonBrick);
      wallPlane(`${ID}-tier-${tier.top}-east`, f.east, brick, 0, f.east.length, bottom, top - bottom, -0.16);
      wallPlane(`${ID}-tier-${tier.top}-south`, f.south, brick, 0, f.south.length, bottom, top - bottom, -0.16);
      wallPlane(`${ID}-tier-${tier.top}-north`, f.north, brick, 0, f.north.length, bottom, top - bottom, -0.16);
      wallPlane(`${ID}-tier-${tier.top}-west`, f.west, commonBrick, 0, f.west.length, bottom, top - bottom, -0.16);
      bayRun(f.east, -f.east.length / 2, f.east.length / 2, storyFrom, tier.top, bottom, top);
      bayRun(f.south, -f.south.length / 2, f.south.length / 2, storyFrom, tier.top, bottom, top);
      bayRun(f.north, -f.north.length / 2, f.north.length / 2, storyFrom, tier.top, bottom, top);
      bayRun(f.west, -f.west.length / 2, f.west.length / 2, storyFrom, tier.top, bottom, top);
      // Terrace roof + paneled parapet + finials on exposed edges.
      slab(`${ID}-tier-${tier.top}-roof`, r, top + 0.02, roofMat);
      for (const [key, side] of Object.entries(f) as [string, Side][]) {
        
        stoneBatch.on(side, 0, top + 0.42, side.length, 0.84, 0.34, -0.1);
        stoneBatch.on(side, 0, top + 0.92, side.length, 0.18, 0.48, -0.1);
        const n = Math.max(2, Math.round(side.length / MODULE));
        for (let k = 0; k <= n; k++) {
          const lat = -side.length / 2 + (side.length * k) / n;
          const p = place(side, lat, top + 0.95, -0.12);
          finials.at(p.x, p.y, p.z, 1.15, 1.5, 1.15, side.yaw);
        }
      }
    });

    /* ---------- clock tower ---------- */
    const clockRect: Rect = { x0: E - 10.6 - 8.5, x1: E - 10.6, z0: midZ - 10.5, z1: midZ + 10.5 };
    const ct = sidesOf(clockRect);
    const ctBottom = storyY(29);
    const ctTop = storyY(34);
    box(`${ID}-clock-tower-core`, clockRect.x1 - clockRect.x0 - 0.3, ctTop - ctBottom,
      clockRect.z1 - clockRect.z0 - 0.3, (clockRect.x0 + clockRect.x1) / 2,
      (ctBottom + ctTop) / 2, midZ, brick);
    for (const [key, side] of Object.entries(ct) as [string, Side][]) {
      wallPlane(`${ID}-clock-tower-${key}`, side, brick, 0, side.length, ctBottom, ctTop - ctBottom, -0.16);
      // Rusticated corner piers past the parapet.
      for (const end of [-1, 1]) {
        basePiers.on(side, end * (side.length / 2 - 0.65), (ctBottom + ctTop) / 2 + 0.6,
          1.3, ctTop - ctBottom + 1.2, 0.55, 0.08);
        const p = place(side, end * (side.length / 2 - 0.65), ctTop + 1.2, 0.02);
        finials.at(p.x, p.y, p.z, 1.5, 2.0, 1.5, side.yaw);
      }
    }
    // Windows below clocks, stories 29-30, east + west.
    for (const side of [ct.east, ct.west]) {
      for (const lat of [-6.4, -2.2, 2.2, 6.4]) {
        addWindow(side, lat, 29); addWindow(side, lat, 30);
      }
    }
    // Oversized consoles flanking north/south (stories 29-30).
    const consoleShape = new THREE.Shape();
    const ch = storyY(31) - ctBottom;
    consoleShape.moveTo(0, 0);
    consoleShape.lineTo(2.6, 0);
    consoleShape.quadraticCurveTo(2.6, ch * 0.55, 0.7, ch * 0.8);
    consoleShape.lineTo(0.7, ch);
    consoleShape.lineTo(0, ch);
    consoleShape.closePath();
    const consoleGeo = new THREE.ExtrudeGeometry(consoleShape, { depth: 1.4, bevelEnabled: false });
    // Consoles hug the tower edges (tower is 8.5 m wide in x, so
    // offsets stay inside +-4.25) and embed 0.1 into the face.
    const ctCx = (clockRect.x0 + clockRect.x1) / 2;
    for (const southSide of [true, false]) {
      for (const off of [-3.55, 3.55]) {
        const m = mesh(`${ID}-console-${southSide ? 'south' : 'north'}-${off}`,
          consoleGeo, trim,
          ctCx + off + (southSide ? 0.7 : -0.7), ctBottom,
          southSide ? clockRect.z1 - 0.1 : clockRect.z0 + 0.1,
          southSide ? -Math.PI / 2 : Math.PI / 2);
        m.rotation.order = 'YXZ';
      }
    }
    // Clocks.
    const starMat = std({ map: starTex ?? null, transparent: true, roughness: 0.4 });
    const clockHands = (side: Side, y: number, out: number, scale: number, mat: THREE.Material) => {
      const hour = box(`${ID}-clock-hour-${side.yaw}`, 0.34 * scale, 2.0 * scale, 0.16,
        0, 0, 0, mat);
      const hp = place(side, -0.55 * scale, y + 0.55 * scale, out);
      hour.position.set(hp.x, hp.y, hp.z); hour.rotation.y = side.yaw; hour.rotation.z = 0.8;
      const minute = box(`${ID}-clock-minute-${side.yaw}`, 0.26 * scale, 3.0 * scale, 0.16, 0, 0, 0, mat);
      const mp = place(side, 1.05 * scale, y + 0.35 * scale, out);
      minute.position.set(mp.x, mp.y, mp.z); minute.rotation.y = side.yaw; minute.rotation.z = -1.25;
      const capP = place(side, 0, y, out + 0.05);
      const cap = mesh(`${ID}-clock-cap-${side.yaw}`,
        new THREE.CylinderGeometry(0.3 * scale, 0.3 * scale, 0.24, 16), mat, capP.x, capP.y, capP.z);
      cap.rotation.set(Math.PI / 2, side.yaw, 0, 'YXZ');
    };
    const bigClockY = storyY(32) + 0.6;
    for (const side of [ct.east, ct.west]) {
      planeOn(`${ID}-clock-field-${side.yaw}`, side,
        std({ map: clockFieldTex ?? null, roughness: 0.8 }), 0, bigClockY, 8.6, 8.6, 0.06);
      const ringP = place(side, 0, bigClockY, 0.14);
      const ring = mesh(`${ID}-clock-ring-${side.yaw}`,
        new THREE.TorusGeometry(3.85, 0.14, 8, 64), trim, ringP.x, ringP.y, ringP.z, side.yaw);
      void ring;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        planeOn(`${ID}-clock-star-${side.yaw}-${i}`, side, starMat,
          Math.sin(a) * 3.05, bigClockY + Math.cos(a) * 3.05, 1.05, 1.05, 0.16);
      }
      clockHands(side, bigClockY, 0.3, 1, darkBronze);
      wallPlane(`${ID}-wave-frieze-${side.yaw}`, side, wave, 0, side.length - 2.6,
        bigClockY + 4.6, 1.5, 0.02, 2.2);
    }
    const sideClockY = storyY(31) + 0.4;
    for (const side of [ct.south, ct.north]) {
      const p = place(side, 0, sideClockY, 0.1);
      const back = mesh(`${ID}-side-clock-${side.yaw}`,
        new THREE.CylinderGeometry(2.45, 2.45, 0.32, 48), darkBronze, p.x, p.y, p.z);
      back.rotation.set(Math.PI / 2, side.yaw, 0, 'YXZ');
      const frame = mesh(`${ID}-side-clock-frame-${side.yaw}`,
        new THREE.TorusGeometry(2.48, 0.11, 8, 64), bronze, p.x, p.y, p.z, side.yaw);
      void frame;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        planeOn(`${ID}-side-clock-star-${side.yaw}-${i}`, side, starMat,
          Math.sin(a) * 1.85, sideClockY + Math.cos(a) * 1.85, 0.72, 0.72, 0.3);
      }
      clockHands(side, sideClockY, 0.42, 0.68, std({ color: 0xd9c48a, roughness: 0.4, metalness: 0.6 }));
    }
    slab(`${ID}-clock-tower-roof`, clockRect, ctTop + 0.02, roofMat);

    /* ---------- globe crown ---------- */
    const gb: Rect = { x0: clockRect.x0 + 1.5, x1: clockRect.x1 - 1.5, z0: midZ - 8, z1: midZ + 8 };
    box(`${ID}-globe-base`, gb.x1 - gb.x0, 1.6, gb.z1 - gb.z0, (gb.x0 + gb.x1) / 2, ctTop + 0.8, midZ, trim);
    for (const [key, side] of Object.entries(sidesOf(gb)) as [string, Side][]) {
      wallPlane(`${ID}-globe-wave-${key}`, side, wave, 0, side.length, ctTop + 1.6, 1.3, 0.04, 2.2);
      for (const end of [-1, 1]) {
        const p = place(side, end * (side.length / 2 - 0.5), ctTop + 1.6, 0);
        finials.at(p.x, p.y, p.z, 1.3, 1.9, 1.3, side.yaw);
      }
    }
    const pedestalPts = [
      new THREE.Vector2(3.4, 0), new THREE.Vector2(3.4, 0.5), new THREE.Vector2(2.5, 1.0),
      new THREE.Vector2(2.2, 1.8), new THREE.Vector2(2.7, 2.4), new THREE.Vector2(2.9, 3.0),
    ];
    mesh(`${ID}-globe-pedestal`, new THREE.LatheGeometry(pedestalPts, 28), copper,
      (clockRect.x0 + clockRect.x1) / 2, ctTop + 2.9, midZ);
    const globeR = 2.9;
    const globeY = ctTop + 5.9 + globeR - 0.4;
    const globe = mesh(`${ID}-globe`, new THREE.SphereGeometry(globeR, 40, 28),
      std({ map: globeTex ?? null, emissive: 0xffe9bb, emissiveMap: globeTex ?? null,
        emissiveIntensity: 0.28, roughness: 0.35, metalness: 0.3 }),
      (clockRect.x0 + clockRect.x1) / 2, globeY, midZ);
    void globe;
    const ribs = new Batch(copper, new THREE.TorusGeometry(1, 0.02, 6, 64));
    for (let i = 1; i < 9; i++) {
      const theta = (i / 9) * Math.PI - Math.PI / 2;
      const r = (globeR + 0.03) * Math.cos(theta);
      pose.position.set((clockRect.x0 + clockRect.x1) / 2, globeY + (globeR + 0.03) * Math.sin(theta), midZ);
      pose.rotation.set(Math.PI / 2, 0, 0); pose.scale.set(r, r, r);
      pose.updateMatrix(); ribs.mats.push(pose.matrix.clone());
    }
    const latRibs = new Batch(copper, new THREE.TorusGeometry(1, 0.02, 6, 64).rotateX(Math.PI / 2));
    for (let i = 0; i < 10; i++) {
      pose.position.set((clockRect.x0 + clockRect.x1) / 2, globeY, midZ);
      pose.rotation.set(0, (i / 10) * Math.PI, 0);
      pose.scale.set(globeR + 0.03, globeR + 0.03, globeR + 0.03);
      pose.updateMatrix(); latRibs.mats.push(pose.matrix.clone());
    }
    mesh(`${ID}-globe-cap`, new THREE.CylinderGeometry(0.35, 0.55, 0.8, 16), copper,
      (clockRect.x0 + clockRect.x1) / 2, globeY + globeR + 0.25, midZ);

    /* ---------- rear theatre wing ---------- */
    const wingSouth: Rect = { x0: W, x1: towerBack, z0: midZ, z1: S };
    const wingNorth: Rect = { x0: W, x1: towerBack, z0: N, z1: midZ };
    const nwBay: Rect = { x0: W, x1: W + MODULE * 1.6, z0: N, z1: N + MODULE * 2 };
    const wing = (name: string, r: Rect, topStory: number, exposeEast = false) => {
      const top = storyY(topStory);
      box(`${ID}-${name}-core`, r.x1 - r.x0 - 0.3, top - baseTop, r.z1 - r.z0 - 0.3,
        (r.x0 + r.x1) / 2, (baseTop + top) / 2, (r.z0 + r.z1) / 2, commonBrick);
      const f = sidesOf(r);
      for (const [key, side] of Object.entries(f) as [string, Side][]) {
        // East faces of the main wings abut the tower; the NW bay's
        // east face stands clear above the north wing roof, so it
        // gets a finished elevation like every other exposed face.
        if (key === 'east' && !exposeEast) continue;
        wallPlane(`${ID}-${name}-${key}`, side, exposeEast ? brick : commonBrick, 0, side.length, baseTop, top - baseTop, -0.16);
        bayRun(side, -side.length / 2, side.length / 2, 6, topStory, baseTop, top);
        stoneBatch.on(side, 0, top + 0.4, side.length, 0.8, 0.34, -0.1);
        stoneBatch.on(side, 0, top + 0.88, side.length, 0.18, 0.48, -0.1);
      }
      slab(`${ID}-${name}-roof`, r, top + 0.02, roofMat);
      // Roof detail for top-down/fly views: paving seams, bulkhead,
      // vents, skylight, mechanical boxes, parapet inner cap.
      const rw = r.x1 - r.x0, rd = r.z1 - r.z0;
      for (let i = 1; i < 6; i++) {
        darkBatch.at(r.x0 + (rw * i) / 6, top + 0.06, (r.z0 + r.z1) / 2, 0.18, 0.08, rd - 1.2);
        darkBatch.at((r.x0 + r.x1) / 2, top + 0.06, r.z0 + (rd * i) / 6, rw - 1.2, 0.08, 0.18);
      }
      box(`${ID}-${name}-bulkhead`, Math.min(7, rw * 0.3), 2.6, Math.min(6, rd * 0.3),
        r.x0 + rw * 0.3, top + 1.3, r.z0 + rd * 0.32, brick);
      box(`${ID}-${name}-bulkhead-cap`, Math.min(7.6, rw * 0.3 + 0.6), 0.35, Math.min(6.6, rd * 0.3 + 0.6),
        r.x0 + rw * 0.3, top + 2.75, r.z0 + rd * 0.32, trim);
      box(`${ID}-${name}-skylight-frame`, Math.min(9.6, rw * 0.4 + 0.6), 0.5, Math.min(5.6, rd * 0.24 + 0.6),
        r.x0 + rw * 0.62, top + 0.25, r.z0 + rd * 0.68, darkBronze);
      box(`${ID}-${name}-skylight`, Math.min(9, rw * 0.4), 0.9, Math.min(5, rd * 0.24),
        r.x0 + rw * 0.62, top + 0.45, r.z0 + rd * 0.68, tripartite);
      roofs.at((r.x0 + r.x1) / 2, top + 0.9, (r.z0 + r.z1) / 2, 6, 1.8, 5);
      roofs.at(r.x0 + 6, top + 0.7, r.z0 + 6, 4, 1.4, 4);
      roofs.at(r.x1 - 5, top + 0.6, r.z1 - 5, 3.4, 1.2, 3.4);
      for (const [fx, fz] of [[0.18, 0.78], [0.82, 0.2], [0.5, 0.88]] as const) {
        mesh(`${ID}-${name}-vent-${fx}`,
          new THREE.CylinderGeometry(0.55, 0.7, 1.7, 12), copper,
          r.x0 + rw * fx, top + 0.85, r.z0 + rd * fz);
        mesh(`${ID}-${name}-vent-cap-${fx}`,
          new THREE.CylinderGeometry(0.85, 0.6, 0.5, 12), darkBronze,
          r.x0 + rw * fx, top + 1.9, r.z0 + rd * fz);
      }
    };
    wing('wing-south', wingSouth, 13);
    wing('wing-north', wingNorth, 10);
    wing('wing-nw-bay', nwBay, 15, true);

    /* ---------- five-storey limestone base ---------- */
    box(`${ID}-base-core`, lot.x1 - lot.x0 - 0.3, baseTop, lot.z1 - lot.z0 - 0.3,
      (lot.x0 + lot.x1) / 2, baseTop / 2, midZ, limestone);
    const baseSides = sidesOf(lot);
    for (const [key, side] of Object.entries(baseSides) as [string, Side][]) {
      wallPlane(`${ID}-base-${key}`, side, limestone, 0, side.length, 0, baseTop, -0.3);
      // Strong cornice + string courses.
      stoneBatch.on(side, 0, baseTop + 0.32, side.length + 0.6, 0.64, 0.85, -0.05);
      stoneBatch.on(side, 0, baseTop - 0.25, side.length, 0.4, 0.6, -0.12);
      stoneBatch.on(side, 0, GROUND + 0.25, side.length, 0.5, 0.55, -0.14);
      // Rusticated piers + tripartite bays stories 2-4 + cartouches story 5.
      const count = Math.max(2, Math.round(side.length / (MODULE * 1.35)));
      const step = side.length / count;
      for (let i = 0; i < count; i++) {
        const c = -side.length / 2 + step * (i + 0.5);
        for (const story of [2, 3, 4]) {
          const y = storyY(story) + 1.75;
          baseGlass.on(side, c, y, step - 1.5, 2.9, 1, -0.02);
          if (story < 4) spandrels.on(side, c, y + 1.72, step - 1.5, 0.62, 1, 0.02);
        }
        // Cartouche storey: small paired windows + oval cartouche between.
        const y5 = storyY(5) + 1.7;
        windows.on(side, c - 0.95, y5, 1.15, 1.8, 1, -0.02);
        windows.on(side, c + 0.95, y5, 1.15, 1.8, 1, -0.02);
        const cp = place(side, c, y5 + 0.1, -0.1);
        pose.position.set(cp.x, cp.y, cp.z); pose.rotation.set(0, side.yaw, 0);
        pose.scale.set(1.15, 1.5, 0.35); pose.updateMatrix();
        cartouches.mats.push(pose.matrix.clone());
        if (i > 0) basePiers.on(side, -side.length / 2 + step * i, (GROUND + baseTop) / 2,
          1.35, baseTop - GROUND, 0.5, -0.05);
      }
      basePiers.on(side, -side.length / 2 + 0.7, baseTop / 2, 1.4, baseTop, 0.55, -0.02);
      basePiers.on(side, side.length / 2 - 0.7, baseTop / 2, 1.4, baseTop, 0.55, -0.02);
    }

    /* ---------- ground floor: Broadway storefronts ---------- */
    const east = baseSides.east;
    const signTex = (draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
      w = 1024, h = 160) => canvas(w, h, (g) => draw(g, w, h));
    const textSign = (text: string, fg: string, bg: string, font = 'bold 92px system-ui') =>
      signTex((g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, w / 2, h / 2 + 4, w - 40);
      });
    const shopMats = [3, 9, 21].map((seed) => {
      const t = shopTex(seed);
      return std({ map: t ?? null, emissive: 0xffffff, emissiveMap: t ?? null,
        emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.15 });
    });
    // Segments south -> north (lat + is north on east face).
    const tenants = [
      { name: 'rock-shop', text: 'ROCK SHOP', fg: '#ffffff', bg: '#16120e', lat: -24.5, w: 10 },
      { name: 'taco-bell', text: 'TACO BELL', fg: '#d9b8f2', bg: '#2a1240', lat: 2.5, w: 9 },
      { name: 'bubba-gump', text: 'Bubba Gump', fg: '#ffffff', bg: '#7a1f1f', lat: 14.5, w: 10 },
      { name: 'raising-canes', text: "Raising Cane's", fg: '#ffffff', bg: '#b02020', lat: 25, w: 10 },
    ];
    tenants.forEach((t, i) => {
      planeOn(`${ID}-shop-${t.name}`, east, shopMats[i % shopMats.length]!, t.lat, 2.15, t.w, 4.3, -0.12);
      planeOn(`${ID}-sign-${t.name}`, east,
        new THREE.MeshBasicMaterial({ map: textSign(t.text, t.fg, t.bg) ?? null }),
        t.lat, 4.95, t.w, 1.05, -0.05);
      darkBatch.on(east, t.lat, 4.35, t.w + 0.3, 0.28, 0.4, -0.02);
      // Doors.
      for (const d of [-2.6, 0, 2.6]) {
        metal.on(east, t.lat + d, 1.55, 1.15, 3.1, 0.18, 0.02);
      }
    });
    // Old Broadway entrance, double-height limestone frame (retail now).
    planeOn(`${ID}-old-entrance-glass`, east, shopMats[1]!, 8.2, 2.6, 3.4, 5.2, -0.12);
    stoneBatch.on(east, 6.2, 3.1, 0.7, 6.2, 0.5, 0.02);
    stoneBatch.on(east, 10.2, 3.1, 0.7, 6.2, 0.5, 0.02);
    stoneBatch.on(east, 8.2, 6.35, 4.7, 0.6, 0.5, 0.02);

    /* ---------- theatre arch + script + marquee ---------- */
    const archLat = -13.5;
    // Ornate arch surround: extruded arch frame with ornament texture.
    const archShape = new THREE.Shape();
    archShape.moveTo(-6.4, 0); archShape.lineTo(-6.4, 7.5);
    archShape.absarc(0, 7.5, 6.4, Math.PI, 0, true);
    archShape.lineTo(6.4, 0); archShape.lineTo(4.7, 0); archShape.lineTo(4.7, 7.5);
    archShape.absarc(0, 7.5, 4.7, 0, Math.PI, false);
    archShape.lineTo(-4.7, 0); archShape.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.85, bevelEnabled: false });
    const archP = place(east, archLat, GROUND - 0.4, -0.1);
    const arch = mesh(`${ID}-arch`, archGeo, ornament, archP.x, archP.y, archP.z, east.yaw);
    arch.rotation.order = 'YXZ';
    // Arched glass inside + transom.
    const glassShape = new THREE.Shape();
    glassShape.moveTo(-4.7, 0); glassShape.lineTo(-4.7, 7.5);
    glassShape.absarc(0, 7.5, 4.7, Math.PI, 0, true);
    glassShape.lineTo(4.7, 0); glassShape.closePath();
    const archGlassP = place(east, archLat, GROUND - 0.4, 0.02);
    mesh(`${ID}-arch-glass`, new THREE.ShapeGeometry(glassShape), tripartite,
      archGlassP.x, archGlassP.y, archGlassP.z, east.yaw);
    // Mullions over arch glass.
    for (const d of [-3.1, -1.55, 0, 1.55, 3.1]) {
      metal.on(east, archLat + d, GROUND + 3.4, 0.22, 8.6, 0.16, -0.16);
    }
    metal.on(east, archLat, GROUND + 4.6, 9.4, 0.3, 0.16, -0.16);
    const transomTex = signTex((g, w, h) => {
      g.fillStyle = '#241d14'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a86a'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#e8dcc0'; g.textAlign = 'center';
      g.font = 'bold 72px Georgia, serif'; g.fillText('1501', w / 2, 70);
      g.font = 'bold 36px Georgia, serif'; g.fillText('B R O A D W A Y', w / 2, 122);
    }, 640, 160);
    planeOn(`${ID}-arch-transom`, east,
      new THREE.MeshBasicMaterial({ map: transomTex ?? null }),
      archLat, GROUND + 6.4, 7.6, 1.9, 0.6);
    // Bulb Paramount script, transparent.
    const scriptTex = canvas(1400, 340, (g) => {
      g.clearRect(0, 0, 1400, 340);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const scriptFont = 'italic 700 215px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive';
      g.font = scriptFont;
      g.lineWidth = 10; g.strokeStyle = '#1c130c';
      g.strokeText('Paramount', 700, 140, 1300);
      g.fillStyle = '#2e2014';
      g.fillText('Paramount', 700, 140, 1300);
      g.font = '700 42px Georgia, serif'; g.fillStyle = '#241a10';
      g.fillText('B U I L D I N G', 760, 300);
    });
    planeOn(`${ID}-paramount-script`, east,
      new THREE.MeshBasicMaterial({ map: scriptTex ?? null, transparent: true }),
      archLat, baseTop - 1.5, 17.5, 4.25, 1.15);
    // Marquee: shaped canopy, crest, LED panel, medallions, soffit.
    const marqueeY = 4.55;
    box(`${ID}-marquee-canopy`, 3.6, 0.45, 19, E + 1.55, marqueeY + 1.55, midZ - archLat * -1 - 27, darkBronze);
    // (canopy z corrected below via explicit position)
    const canopy = group.getObjectByName(`${ID}-marquee-canopy`)!;
    const archWorld = place(east, archLat, 0, 0);
    canopy.position.set(E + 1.55, marqueeY + 1.55, archWorld.z);
    const soffit = box(`${ID}-marquee-soffit`, 3.5, 0.12, 18.6, E + 1.55, marqueeY + 1.28, archWorld.z,
      new THREE.MeshBasicMaterial({ color: 0xffe7b3 }));
    void soffit;
    const ledTex = signTex((g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#2a0b10'); grad.addColorStop(0.5, '#6e1420'); grad.addColorStop(1, '#2a0b10');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffd25a'; g.textAlign = 'center';
      g.font = '900 76px system-ui'; g.fillText('HARD ROCK CAFE', w / 2, 82);
      g.fillStyle = '#ffffff'; g.font = '800 44px system-ui';
      g.fillText('TIMES SQUARE', w / 2, 138);
      g.fillStyle = 'rgba(0,0,0,.18)';
      for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    }, 1024, 160);
    planeOn(`${ID}-marquee-led`, east,
      new THREE.MeshBasicMaterial({ map: ledTex ?? null }),
      archLat, marqueeY + 0.55, 17.5, 1.9, 3.35);
    const crestTex = canvas(512, 256, (g) => {
      g.clearRect(0, 0, 512, 256);
      g.fillStyle = '#3b3024';
      g.beginPath();
      g.moveTo(16, 250); g.lineTo(16, 110);
      g.quadraticCurveTo(16, 52, 92, 46);
      g.quadraticCurveTo(256, -10, 420, 46);
      g.quadraticCurveTo(496, 52, 496, 110);
      g.lineTo(496, 250); g.closePath(); g.fill();
      g.strokeStyle = '#a8845a'; g.lineWidth = 7; g.stroke();
      g.fillStyle = '#1c1611'; g.fillRect(52, 88, 408, 118);
      g.shadowColor = '#ff3a2e'; g.shadowBlur = 22;
      g.fillStyle = '#ff4a3a'; g.textAlign = 'center';
      g.font = 'italic 800 92px Georgia, serif';
      g.fillText('Hard Rock', 256, 172, 390);
      g.shadowBlur = 0;
      g.fillStyle = '#ffe9a8';
      for (let x = 40; x < 480; x += 26) {
        g.beginPath(); g.arc(x, 96, 4.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x, 198, 4.5, 0, Math.PI * 2); g.fill();
      }
    });
    planeOn(`${ID}-marquee-crest`, east,
      new THREE.MeshBasicMaterial({ map: crestTex ?? null, transparent: true }),
      archLat, marqueeY + 3.1, 10.5, 5.25, 3.3);
    for (const end of [-1, 1]) {
      const p = place(east, archLat + end * 9.6, marqueeY + 0.7, 3.1);
      const med = mesh(`${ID}-marquee-medallion-${end}`,
        new THREE.CylinderGeometry(1.35, 1.35, 0.4, 28), bronze, p.x, p.y, p.z);
      med.rotation.set(Math.PI / 2, east.yaw, 0, 'YXZ');
      const logoTex = canvas(256, 256, (g) => {
        g.fillStyle = '#e8b52c'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c4161c'; g.beginPath(); g.arc(128, 128, 106, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f4a21d'; g.beginPath(); g.arc(128, 128, 82, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.textAlign = 'center';
        g.font = 'italic 800 44px Georgia, serif'; g.fillText('Hard Rock', 128, 122);
        g.fillStyle = '#c4161c'; g.fillRect(66, 140, 124, 34);
        g.fillStyle = '#ffffff'; g.font = '800 28px system-ui'; g.fillText('CAFE', 128, 166);
      });
      planeOn(`${ID}-marquee-logo-${end}`, east,
        new THREE.MeshBasicMaterial({ map: logoTex ?? null, transparent: true }),
        archLat + end * 9.6, marqueeY + 0.7, 2.5, 2.5, 3.36);
    }
    // Entrance doors under marquee, brass + glass.
    for (let i = 0; i < 6; i++) {
      metal.on(east, archLat - 5 + i * 2, 1.9, 1.7, 3.8, 0.2, 0.05);
    }
    planeOn(`${ID}-entrance-glass`, east, shopMats[0]!, archLat, 2.1, 12.5, 4.2, -0.14);

    /* ---------- neon guitar, 43rd corner ---------- */
    const guitarTex = canvas(256, 1024, (g) => {
      g.fillStyle = '#141114'; g.fillRect(0, 0, 256, 1024);
      g.strokeStyle = '#4a3b28'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 1014);
      g.fillStyle = '#ffe9a8';
      for (let y = 24; y < 1010; y += 34) {
        g.beginPath(); g.arc(20, y, 4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(236, y, 4, 0, Math.PI * 2); g.fill();
      }
      const cx = 128;
      g.shadowColor = '#ff7a1a'; g.shadowBlur = 18;
      g.fillStyle = '#3a2412';
      g.beginPath();
      g.moveTo(cx - 34, 56); g.lineTo(cx + 34, 56); g.lineTo(cx + 25, 172); g.lineTo(cx - 25, 172);
      g.closePath(); g.fill();
      g.fillStyle = '#e8c76a';
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.arc(cx - 45, 80 + i * 34, 8, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 45, 80 + i * 34, 8, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#5a3418'; g.fillRect(cx - 17, 172, 34, 430);
      g.shadowBlur = 0;
      g.fillStyle = '#d9c9a0';
      for (let y = 192; y < 600; y += 30) g.fillRect(cx - 17, y, 34, 3);
      // Sunburst body.
      const body = g.createRadialGradient(cx, 760, 18, cx, 760, 150);
      body.addColorStop(0, '#f2b23e'); body.addColorStop(0.55, '#d96a1e'); body.addColorStop(1, '#7a1f10');
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(cx - 52, 600);
      g.bezierCurveTo(cx - 105, 640, cx - 88, 730, cx - 96, 800);
      g.bezierCurveTo(cx - 102, 905, cx - 55, 965, cx, 965);
      g.bezierCurveTo(cx + 55, 965, cx + 102, 905, cx + 96, 800);
      g.bezierCurveTo(cx + 88, 730, cx + 105, 640, cx + 52, 600);
      g.bezierCurveTo(cx + 28, 628, cx - 28, 628, cx - 52, 600);
      g.fill();
      g.strokeStyle = '#ffcf7a'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#2b1a0c';
      g.fillRect(cx - 42, 700, 84, 20); g.fillRect(cx - 42, 762, 84, 20);
      g.strokeStyle = 'rgba(255,240,210,.75)'; g.lineWidth = 2;
      for (const dx of [-12, -6, 0, 6, 12]) {
        g.beginPath(); g.moveTo(cx + dx, 180); g.lineTo(cx + dx * 1.6, 880); g.stroke();
      }
      g.fillStyle = '#ffffff'; g.textAlign = 'center';
      g.font = 'italic 800 40px Georgia, serif';
      g.shadowColor = '#ff3a2e'; g.shadowBlur = 14;
      g.fillText('Hard Rock', cx, 872);
      g.font = '800 30px system-ui'; g.fillText('CAFE', cx, 912);
    });
    box(`${ID}-guitar-cabinet`, 0.7, 13.5, 3.6, E + 1.15, 11.5, S - 2.6, bronze);
    planeOn(`${ID}-guitar`, east,
      new THREE.MeshBasicMaterial({ map: guitarTex ?? null }),
      -27.9, 11.5, 3.4, 13.2, 1.55);
    // LED blade above guitar, stories 7-10.
    const bladeTex = canvas(256, 1024, (g) => {
      g.fillStyle = '#2a0b10'; g.fillRect(0, 0, 256, 1024);
      g.strokeStyle = '#a8845a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 1008);
      g.fillStyle = '#ffd25a'; g.textAlign = 'center';
      g.font = '900 92px system-ui';
      'HARDROCK'.split('').forEach((ch, i) => g.fillText(ch, 128, 120 + i * 112));
    });
    planeOn(`${ID}-led-blade`, east,
      new THREE.MeshBasicMaterial({ map: bladeTex ?? null }),
      -27.9, storyY(8) + 3, 3.4, 10.5, 1.35);

    // Guitar/blade/marquee side edges: bulb strips + logo returns so
    // the south/north elevations read as lit signs, not black blobs.
    const edgeTex = canvas(64, 512, (g) => {
      g.fillStyle = '#3a2c1c'; g.fillRect(0, 0, 64, 512);
      g.fillStyle = '#ffe9a8';
      for (let y = 18; y < 512; y += 36) { g.beginPath(); g.arc(32, y, 9, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#ff7a1a'; g.fillRect(6, 0, 5, 512); g.fillRect(53, 0, 5, 512);
    });
    const edgeMat = new THREE.MeshBasicMaterial({ map: edgeTex ?? null });
    for (const s of [-1, 1]) {
      const gp = mesh(`${ID}-guitar-edge-${s}`, new THREE.PlaneGeometry(0.72, 13.4), edgeMat,
        E + 1.15, 11.5, S - 2.6 + s * 1.82, s > 0 ? 0 : Math.PI);
      void gp;
      mesh(`${ID}-blade-edge-${s}`, new THREE.PlaneGeometry(0.5, 10.4), edgeMat,
        E + 1.0, storyY(8) + 3, S - 2.6 + s * 1.72, s > 0 ? 0 : Math.PI);
      // Marquee return logo panel facing south/north.
      const rp3 = place(east, archLat + s * 9.62, marqueeY + 0.55, 1.75);
      const logoSide = canvas(256, 256, (g) => {
        g.fillStyle = '#241a12'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#e8b52c'; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c4161c'; g.beginPath(); g.arc(128, 128, 94, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f4a21d'; g.beginPath(); g.arc(128, 128, 72, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.textAlign = 'center';
        g.font = 'italic 800 38px Georgia, serif'; g.fillText('Hard Rock', 128, 124);
        g.font = '800 26px system-ui'; g.fillText('CAFE', 128, 160);
      });
      mesh(`${ID}-marquee-return-logo-${s}`, new THREE.PlaneGeometry(3.3, 1.95),
        new THREE.MeshBasicMaterial({ map: logoSide ?? null }),
        rp3.x, rp3.y, rp3.z + (s > 0 ? -0.28 : 0.28), s > 0 ? Math.PI : 0);
    }

    /* ---------- 43rd St office entrance + banners ---------- */
    const south = baseSides.south;
    planeOn(`${ID}-office-entrance`, south, shopMats[2]!, 14, 2.3, 9, 4.6, -0.12);
    const officeSign = planeOn(`${ID}-office-sign`, south,
      new THREE.MeshBasicMaterial({ map: textSign('1501 Broadway', '#e8dcc0', '#3a2f22', 'bold 72px Georgia, serif') ?? null }),
      14, 5.35, 9.5, 1.1, 0.55);
    void officeSign;
    box(`${ID}-office-marquee`, 10.5, 0.35, 2.2, 0, 0, 0, bronze)
      .position.set(...(() => { const p = place(south, 14, 4.95, 1.0); return [p.x, p.y, p.z] as const; })());
    for (const lat of [-18, -6, 6, 24]) {
      planeOn(`${ID}-banner-${lat}`, south,
        new THREE.MeshBasicMaterial({ map: textSign('PARAMOUNT', '#ffffff', '#5a1f14', 'bold 64px system-ui') ?? null }),
        lat, 12.5, 1.7, 8.5, 0.35);
    }
    // South + north ground storefronts (simpler rhythm).
    for (const side of [south, baseSides.north]) {
      for (let lat = -24; lat <= 24; lat += 12) {
        if (side === south && Math.abs(lat - 14) < 7) continue;
        planeOn(`${ID}-side-shop-${side.yaw}-${lat}`, side, shopMats[Math.abs(lat) % 3]!,
          lat, 2.15, 10, 4.3, -0.12);
      }
    }


    // West (8th Ave) ground floor: storefront rhythm like the other
    // frontages, generic shop glass (no invented tenants), doors,
    // dark transom band and a service entrance at the north end.
    const west = baseSides.west;
    for (let lat = -24; lat <= 24; lat += 12) {
      planeOn(`${ID}-west-shop-${lat}`, west, shopMats[Math.abs(lat / 12) % 3]!,
        lat, 2.15, 10, 4.3, -0.12);
      darkBatch.on(west, lat, 4.55, 10.3, 0.55, 0.35, -0.02);
      for (const d of [-2.6, 2.6]) metal.on(west, lat + d, 1.55, 1.15, 3.1, 0.18, 0.02);
    }
    planeOn(`${ID}-west-service-door`, west, darkBronze, 28.5, 1.9, 2.6, 3.8, -0.05);
    stoneBatch.on(west, 28.5, 4.05, 3.4, 0.5, 0.45, -0.02);

    /* ---------- refinement: carved arch, sculpted marquee, entrance ---------- */
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
    const archCenter = place(east, archLat, GROUND + 3.1, 0);
    // Layered arch rings at increasing relief.
    for (const [r, tube, out] of [[6.55, 0.42, 0.95], [5.85, 0.34, 1.25], [5.15, 0.28, 1.5]] as const) {
      const ring = mesh(`${ID}-arch-ring-${r}`,
        new THREE.TorusGeometry(r, tube, 10, 40, Math.PI), trim,
        archCenter.x, archCenter.y, archCenter.z);
      ring.rotation.y = east.yaw;
      ring.position.x += Math.sin(east.yaw) * out;
      ring.position.z += Math.cos(east.yaw) * out;
    }
    // Rosettes + figure blocks along the arch.
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const lat = archLat + Math.cos(a) * 5.85;
      const y = GROUND + 3.1 + Math.sin(a) * 5.85;
      const rp = place(east, lat, y, 1.55);
      const ros = mesh(`${ID}-arch-rosette-${i}`,
        new THREE.CylinderGeometry(0.52, 0.52, 0.4, 12), ornament, rp.x, rp.y, rp.z);
      ros.rotation.set(Math.PI / 2, east.yaw, 0, 'YXZ');
      const fp = place(east, archLat + Math.cos(a) * 6.9, GROUND + 3.1 + Math.sin(a) * 6.9, 1.05);
      const fig = mesh(`${ID}-arch-figure-${i}`,
        new THREE.CapsuleGeometry(0.34, 0.85, 4, 8), trim, fp.x, fp.y, fp.z);
      fig.rotation.z = a - Math.PI / 2;
    }
    // Keystone + impost blocks.
    const keyP = place(east, archLat, GROUND + 9.9, 1.35);
    mesh(`${ID}-arch-keystone`, new THREE.BoxGeometry(1.5, 2.6, 0.9), trim, keyP.x, keyP.y, keyP.z, east.yaw);
    for (const s of [-1, 1]) {
      const ip = place(east, archLat + s * 6.55, GROUND + 3.1, 1.1);
      mesh(`${ID}-arch-impost-${s}`, new THREE.BoxGeometry(1.7, 1.1, 0.9), trim, ip.x, ip.y, ip.z, east.yaw);
      const cp2 = place(east, archLat + s * 6.55, GROUND - 0.2, 1.0);
      mesh(`${ID}-arch-pier-${s}`, new THREE.BoxGeometry(1.6, 6.6, 0.85), ornament, cp2.x, cp2.y, cp2.z, east.yaw);
    }
    // Script sign support struts + bulb spheres proud of facade.
    for (const d of [-6, -3, 0, 3, 6]) {
      const sp = place(east, archLat + d, baseTop - 1.5, 0.55);
      mesh(`${ID}-script-strut-${d}`, new THREE.BoxGeometry(0.16, 0.16, 1.15), darkBronze, sp.x, sp.y, sp.z, east.yaw);
    }
    const scriptBulbs: THREE.Matrix4[] = [];
    for (let i = 0; i <= 40; i++) {
      const lat = archLat - 8 + i * 0.4;
      const y = baseTop - 1.5 + Math.sin(i * 0.55) * 1.15;
      const bp = place(east, lat, y, 1.32);
      pose.position.set(bp.x, bp.y, bp.z); pose.rotation.set(0, 0, 0); pose.scale.set(1, 1, 1);
      pose.updateMatrix(); scriptBulbs.push(pose.matrix.clone());
    }
    const sb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 8), bulbMat, scriptBulbs.length);
    sb.name = `${ID}-script-bulbs`;
    scriptBulbs.forEach((m, i) => sb.setMatrixAt(i, m));
    group.add(sb);

    // Sculpted marquee: extruded crest, side returns, soffit bulbs.
    const crestShape = new THREE.Shape();
    crestShape.moveTo(-5.6, 0); crestShape.lineTo(-5.6, 2.2);
    crestShape.quadraticCurveTo(-5.6, 3.9, -3.4, 4.15);
    crestShape.quadraticCurveTo(0, 5.5, 3.4, 4.15);
    crestShape.quadraticCurveTo(5.6, 3.9, 5.6, 2.2);
    crestShape.lineTo(5.6, 0); crestShape.closePath();
    const crestGeo = new THREE.ExtrudeGeometry(crestShape, { depth: 0.85, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 2 });
    const crestP = place(east, archLat, marqueeY + 0.65, 2.15);
    const crest = mesh(`${ID}-marquee-crest-sculpted`, crestGeo, darkBronze, crestP.x, crestP.y, crestP.z, east.yaw);
    crest.rotation.order = 'YXZ';
    for (const s of [-1, 1]) {
      const rp2 = place(east, archLat + s * 9.35, marqueeY + 0.55, 1.75);
      mesh(`${ID}-marquee-return-${s}`, new THREE.BoxGeometry(0.45, 2.1, 3.5), darkBronze, rp2.x, rp2.y, rp2.z, east.yaw);
      const mp = place(east, archLat + s * 9.6, marqueeY + 0.7, 3.55);
      const ring2 = mesh(`${ID}-marquee-medallion-ring-${s}`,
        new THREE.TorusGeometry(1.42, 0.2, 8, 28), bronze, mp.x, mp.y, mp.z);
      ring2.rotation.y = east.yaw;
    }
    const soffitBulbs: THREE.Matrix4[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i <= 24; i++) {
      const bp = place(east, archLat - 8.6 + i * 0.72, marqueeY + 1.18, 0.7 + row * 1.15);
      pose.position.set(bp.x, bp.y, bp.z); pose.rotation.set(0, 0, 0); pose.scale.set(1, 1, 1);
      pose.updateMatrix(); soffitBulbs.push(pose.matrix.clone());
    }
    const sob = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat, soffitBulbs.length);
    sob.name = `${ID}-marquee-soffit-bulbs`;
    soffitBulbs.forEach((m, i) => sob.setMatrixAt(i, m));
    group.add(sob);
    // Crest finial shell.
    const shellP = place(east, archLat, marqueeY + 6.35, 3.1);
    mesh(`${ID}-marquee-shell`, new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      bronze, shellP.x, shellP.y, shellP.z);

    // Old entrance: pediment, columns, cartouche, steps.
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-3.1, 0); pedShape.lineTo(3.1, 0); pedShape.lineTo(0, 1.5); pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.75, bevelEnabled: false });
    const pedP = place(east, 8.2, 6.7, 0.05);
    const ped = mesh(`${ID}-old-entrance-pediment`, pedGeo, trim, pedP.x, pedP.y, pedP.z, east.yaw);
    ped.rotation.order = 'YXZ';
    for (const s of [-1, 1]) {
      const colp = place(east, 8.2 + s * 2.35, 3.0, 0.55);
      mesh(`${ID}-old-entrance-column-${s}`, new THREE.CylinderGeometry(0.42, 0.48, 6.0, 14), trim, colp.x, colp.y, colp.z);
      const capp = place(east, 8.2 + s * 2.35, 6.15, 0.55);
      mesh(`${ID}-old-entrance-capital-${s}`, new THREE.BoxGeometry(1.15, 0.45, 1.15), trim, capp.x, capp.y, capp.z, east.yaw);
    }
    const cartP = place(east, 8.2, 7.35, 0.95);
    const cart = mesh(`${ID}-old-entrance-cartouche`, new THREE.SphereGeometry(0.62, 14, 12), ornament, cartP.x, cartP.y, cartP.z);
    cart.scale.set(1, 1.35, 0.45);
    const stepP = place(east, 8.2, 0.22, 0.85);
    mesh(`${ID}-old-entrance-steps`, new THREE.BoxGeometry(5.6, 0.44, 1.7), trim, stepP.x, stepP.y, stepP.z, east.yaw);

    /* ---------- finish batches ---------- */
    windows.finish(`${ID}-windows`);
    litWindows.finish(`${ID}-windows-lit`);
    sills.finish(`${ID}-sills`);
    piers.finish(`${ID}-piers`);
    stoneBatch.finish(`${ID}-stone-trim`);
    basePiers.finish(`${ID}-base-piers`);
    baseGlass.finish(`${ID}-base-glass`);
    spandrels.finish(`${ID}-spandrels`);
    metal.finish(`${ID}-metal`);
    darkBatch.finish(`${ID}-dark-metal`);
    roofs.finish(`${ID}-roof-units`);
    finials.finish(`${ID}-finials`);
    cartouches.finish(`${ID}-cartouches`);
    ribs.finish(`${ID}-globe-ribs`);
    latRibs.finish(`${ID}-globe-lat-ribs`);
  }
}
