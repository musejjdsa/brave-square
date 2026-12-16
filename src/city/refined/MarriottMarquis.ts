import * as THREE from 'three';
import { SceneComponent } from '../../core/SceneComponent.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * New York Marriott Marquis, 1535 Broadway, refined per
 * docs/building-refinement.md — replaces the single extrusion.
 * Modelling agent: look up reference images from multiple angles
 * before editing; model as in real life; edit only this file;
 * keep location anchors (footprint x-153..-24, z-313..-254,
 * roof 176.02 m recorded, 50 floors, built 1985).
 *
 * Researched form (accessed 2026-12-16): two long slab wings
 * (45th/46th) around a central atrium over an 8-storey podium.
 * Near-blank light-grey concrete east end walls with vertical slit,
 * horizontal window bands on long faces, penthouse + circular View drum crown,
 * huge billboard wrap on Broadway/45th podium faces, round glass
 * drum restaurant on podium roof, Marquis Theatre marquee and
 * red Marriott blade sign at ground. Verified tenants: Marriott
 * International, Marquis Theatre, The View (record 2026-12-15);
 * screens carry generic LED content only.
 *
 * REFINEMENT-GAPS (grep REFINEMENT-GAPS for later work):
 * - wing window bands are texture, not individual framed units
 *   (floor-band round 2026-12-16: narrow strip/tall spandrel,
 *   atrium balcony stacks, inset View band, sail fins)
 * - atrium stack setbacks estimated from section/TurboSquid
 *   (lower 3 m, upper 11 m, top 21 m from end-wall plane);
 *   stacks span full 22.5 m wing-to-wing width (23.5 m with
 *   embed, 2026-12-16; curve elliptically widened, front fixed)
 * - atrium interior/elevator cabs suggested, not modelled inside;
 *   section view (?section=1, 2026-12-16) shows south wing as
 *   solid background where reference section has atrium void +
 *   stepped east volumes; stack levels approximate vs section
 * - crown: penthouse/View drum proportions from aerials, not surveyed
 * - billboard wrap now segmented along footprint arc with
 *   continuous canvas art; corner radius/seams approximated,
 *   lower-screen division positions estimated from photos
 * - retail/poster-case tenants omitted (unverified currency)
 * - ground round 2026-12-16: entrance sign box/soffit/columns/
 *   bollards/revolving doors, theatre fascia/LED, blade redrawn;
 *   remaining: lobby interior suggested, driveway/porte-cochere
 *   surface not modelled, Starbucks/retail signs omitted
 * - TurboSquid round 2026-12-16: grey palette, dense small
 *   windows in inset field, podium slit band, three atrium
 *   stacks with barrel tops, white View drum, multi-panel
 *   billboard; remaining vs ref: window texture not geometry,
 *   stack curvature/vault approximated, penthouse/drum sizes
 *   estimated, podium small windows simplified
 * - generic screen art (accepted for now)
 */
export class MarriottMarquis extends SceneComponent {
  readonly record: BuildingRecord;

  constructor(record: BuildingRecord, _options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    const H = record.heightM; // 176.02
    const outer = record.footprint[0]!.outer;
    const cx = -88;
    const cz = -283;
    const id = record.id;
    const POD = 26; // podium roof
    const WING_TOP = 164;

    /* ---------- canvas helpers (Node-guarded) ---------- */
    const canvasMat = (
      w: number, h: number,
      draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
      basic = true,
    ): THREE.Material | null => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d')!, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return basic
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1, emissive: 0x9a9a96, emissiveIntensity: 0.62, emissiveMap: tex });
    };

    // Beige concrete panels, horizontal joints (extrude/box UVs in
    // metres on prisms; repeat set so a tile ~ 18 m).
    const concreteMat = ((): THREE.Material => {
      const m = canvasMat(256, 256, (g) => {
        g.fillStyle = '#c8c8c2'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = `rgba(${140 + (i * 37) % 50},${140 + (i * 53) % 50},${135 + (i * 29) % 45},0.12)`;
          g.fillRect((i * 73) % 256, (i * 131) % 256, 7, 5);
        }
        g.strokeStyle = 'rgba(110,110,105,0.5)'; g.lineWidth = 2;
        for (let y = 0; y <= 256; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        for (let x = 0; x <= 256; x += 85) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
      }, false);
      const map = (m as THREE.MeshStandardMaterial | null)?.map;
      if (map) map.repeat.set(1.2, 5);
      return m ?? new THREE.MeshStandardMaterial({ color: 0xc8c8c2, roughness: 0.85, emissive: 0x555550, emissiveIntensity: 0.55 });
    })();

    // Horizontal hotel window bands (reference close-up): narrow
    // glass strip ~1/3 of floor, tall light-beige spandrel below,
    // dark sill shadow line, one wide unit per room bay (~3.5 m).
    const bandMat = ((): THREE.Material => {
      const m = canvasMat(1024, 128, (g) => {
        g.fillStyle = '#b9b9b3'; g.fillRect(0, 0, 1024, 128);
        for (let x = 0; x < 16; x++) {
          g.fillStyle = `rgba(${150 + (x * 29) % 30},${150 + (x * 41) % 30},${145 + (x * 17) % 25},0.4)`;
          g.fillRect(x * 64, 70, 64, 58);
        }
        g.strokeStyle = 'rgba(100,100,95,0.6)'; g.lineWidth = 2;
        for (let x = 0; x <= 16; x++) { g.beginPath(); g.moveTo(x * 64, 66); g.lineTo(x * 64, 128); g.stroke(); }
        // dense small windows: 16 per tile
        for (let x = 0; x < 16; x++) {
          const shade = (x * 7) % 13;
          g.fillStyle = shade === 0 ? '#5a6d78' : shade === 5 ? '#4a4642' : (x % 2 ? '#232a30' : '#171d22');
          g.fillRect(x * 64 + 6, 12, 52, 54);
          g.fillStyle = 'rgba(210,230,245,0.22)';
          g.fillRect(x * 64 + 7, 14, 50, 12);
          g.fillStyle = 'rgba(10,14,18,0.9)';
          g.fillRect(x * 64 + 30, 12, 4, 54);
        }
        g.fillStyle = '#3c3f42'; g.fillRect(0, 66, 1024, 7); // sill ledge shadow
        g.fillStyle = '#d2d2cc'; g.fillRect(0, 0, 1024, 10); // head ledge
        g.fillStyle = '#8f8f89'; g.fillRect(0, 122, 1024, 6);
      }, false);
      const map = (m as THREE.MeshStandardMaterial | null)?.map;
      if (map) map.repeat.set(3, 42);
      return m ?? new THREE.MeshStandardMaterial({ color: 0x8a8a86, roughness: 0.6, emissive: 0x3a3a38, emissiveIntensity: 0.6 });
    })();

    const podiumMat = new THREE.MeshStandardMaterial({ color: 0xa9a9a4, roughness: 0.8, metalness: 0.05, emissive: 0x4c4c48, emissiveIntensity: 0.75 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2e3236, roughness: 0.5, metalness: 0.55, emissive: 0x14171a, emissiveIntensity: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xb5b5b0, roughness: 0.9, emissive: 0x555550, emissiveIntensity: 0.75 });
    const warmGlass = new THREE.MeshStandardMaterial({ color: 0x7a5c38, roughness: 0.2, metalness: 0.2, emissive: 0xe08a3e, emissiveIntensity: 0.42, transparent: true, opacity: 0.94 });
    const coolGlass = new THREE.MeshStandardMaterial({ color: 0x2c424e, roughness: 0.15, metalness: 0.4, emissive: 0x16262f, emissiveIntensity: 0.75 });
    const podiumGlass = new THREE.MeshStandardMaterial({ color: 0x6d828e, roughness: 0.25, metalness: 0.35, emissive: 0x3d505c, emissiveIntensity: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb01e28, roughness: 0.45, emissive: 0x5c0d13, emissiveIntensity: 0.75 });

    /* ---------- distinct part groups ---------- */
    const parts = new Map<string, THREE.Group>();
    let current: THREE.Group = this.group;
    const part = (name: string): THREE.Group => {
      let g = parts.get(name);
      if (!g) {
        g = new THREE.Group();
        g.name = `${id}-${name}`;
        parts.set(name, g);
        this.group.add(g);
      }
      current = g;
      return g;
    };
    const box = (
      name: string, w: number, h: number, d: number,
      x: number, y: number, z: number, material: THREE.Material, ry = 0,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      current.add(mesh);
      return mesh;
    };
    const prism = (
      name: string, pts: [number, number][], y0: number, y1: number,
      material: THREE.Material,
    ): void => {
      const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = name;
      mesh.position.y = y0;
      current.add(mesh);
    };
    const panel = (
      name: string, from: [number, number], to: [number, number],
      y0: number, y1: number, material: THREE.Material, offset = 0.5, thick = 0.5,
    ): THREE.Mesh => {
      const dx = to[0] - from[0]; const dz = to[1] - from[1];
      const len = Math.hypot(dx, dz);
      let nx = dz / len; let nz = -dx / len;
      const mx = (from[0] + to[0]) / 2; const mz = (from[1] + to[1]) / 2;
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      return box(name, len, y1 - y0, thick,
        mx + nx * offset, (y0 + y1) / 2, mz + nz * offset,
        material, Math.atan2(-dz, dx));
    };
    const screenMat = (c1: string, c2: string, label = ''): THREE.Material =>
      canvasMat(512, 256, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, c1); grad.addColorStop(1, c2);
        g.fillStyle = grad; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,0.20)';
        g.beginPath(); g.arc(w * 0.3, h * 0.45, h * 0.36, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillRect(w * 0.56, h * 0.32, w * 0.34, h * 0.10);
        g.fillRect(w * 0.56, h * 0.50, w * 0.25, h * 0.08);
        if (label) {
          g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `bold ${Math.round(h * Math.min(0.2, 3.4 / label.length))}px Arial, sans-serif`;
          g.fillText(label, w / 2, h / 2);
        }
        g.strokeStyle = '#05070a'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
      }) ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(c1) });
    const textMat = (bg: string, fg: string, lines: string[], italic = false): THREE.Material =>
      canvasMat(1024, 256, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        lines.forEach((line, i) => {
          g.font = `${italic ? 'italic ' : ''}bold ${Math.round(h * (lines.length > 1 ? 0.30 : 0.42))}px Arial, sans-serif`;
          g.fillText(line, w / 2, h * ((i + 0.5) / lines.length));
        });
      }) ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(bg) });

    /* ================= podium base ================= */
    part('podium-base');
    prism(`${id}-podium`, outer as [number, number][], 0, POD, podiumMat);
    prism(`${id}-podium-cornice`, outer.map(([x, z]) => [cx + (x - cx) * 1.008, cz + (z - cz) * 1.012] as [number, number]), POD, POD + 0.8, darkMetal);
    prism(`${id}-podium-roof`, outer.map(([x, z]) => [cx + (x - cx) * 0.995, cz + (z - cz) * 0.99] as [number, number]), POD + 0.8, POD + 1.15, roofMat);
    // Podium window bands south/north/west above ground floor.
    panel(`${id}-podium-slit-s`, [-146, -253.6], [-42, -253.7], 20.5, 23.2, coolGlass, 0.35, 0.3);
    panel(`${id}-podium-slit-n`, [-146, -313.1], [-42, -313.1], 20.5, 23.2, coolGlass, 0.35, 0.3);
    panel(`${id}-podium-slit-w`, [-152.6, -310], [-152.6, -258], 20.5, 23.2, coolGlass, 0.35, 0.3);
    for (let i = 0; i < 26; i++) {
      box(`${id}-podium-mull-s${i}`, 0.18, 2.7, 0.18, -140 + i * 3.8, 21.85, -252.9, darkMetal);
      box(`${id}-podium-mull-n${i}`, 0.18, 2.7, 0.18, -140 + i * 3.8, 21.85, -313.8, darkMetal);
    }
    // Stone piers south/north.
    for (let i = 0; i < 18; i++) {
      box(`${id}-podium-pier-s${i}`, 0.8, POD - 10, 0.7, -142 + i * 5.6, 10 + (POD - 10) / 2, -253.1, podiumMat);
      box(`${id}-podium-pier-n${i}`, 0.8, POD - 10, 0.7, -142 + i * 5.6, 10 + (POD - 10) / 2, -313.6, podiumMat);
    }
    // Ground floor: dark reflective glass + stone plinth, south/north.
    const groundGlass = new THREE.MeshStandardMaterial({ color: 0x1d2b33, roughness: 0.12, metalness: 0.5, emissive: 0x2a1f14, emissiveIntensity: 0.55 });
    panel(`${id}-ground-glass-s`, [-148, -253.6], [-44, -253.7], 0.5, 10.8, groundGlass, 0.28, 0.25);
    panel(`${id}-ground-glass-n`, [-148, -313.1], [-44, -313.1], 0.5, 10.8, groundGlass, 0.28, 0.25);
    box(`${id}-plinth-s`, 108, 0.55, 0.7, -96, 0.28, -253.0, darkMetal);
    box(`${id}-plinth-n`, 108, 0.55, 0.7, -96, 0.28, -313.7, darkMetal);
    for (let i = 0; i < 30; i++) {
      box(`${id}-ground-mull-s${i}`, 0.16, 10.3, 0.16, -146 + i * 3.55, 5.65, -253.05, darkMetal);
      box(`${id}-ground-mull-n${i}`, 0.16, 10.3, 0.16, -146 + i * 3.55, 5.65, -313.65, darkMetal);
    }
    box(`${id}-ground-rail-s`, 106, 0.28, 0.3, -96, 10.9, -253.0, darkMetal);
    for (let i = 0; i < 3; i++) {
      box(`${id}-south-retail-${i}`, 3.4, 5.6, 0.3, -146 + i * 4.2, 3.1, -252.9, warmGlass);
      box(`${id}-south-retail-sign-${i}`, 3.4, 0.8, 0.36, -146 + i * 4.2, 6.3, -252.9, screenMat('#10243e', '#7fb2d9'));
    }
    box(`${id}-ground-rail-n`, 106, 0.28, 0.3, -96, 10.9, -313.7, darkMetal);
    for (const ry of [14, 17, 20.1]) {
      box(`${id}-podium-rail-s${ry}`, 98, 0.22, 0.3, -92, ry, -252.95, darkMetal);
      box(`${id}-podium-rail-n${ry}`, 98, 0.22, 0.3, -92, ry, -313.75, darkMetal);
    }

    /* ================= billboard wrap ================= */
    part('billboard-wrap');
    // Reference (east/corner photos): one huge top LED screen over
    // a row of smaller LED screens, black frame bands with repeated
    // small red-M MARRIOTT MARQUIS logos, illuminated retail below.
    // The east podium face is a curved arc (bulge x-26.5, z-284)
    // between SE and NE diagonals, so the wrap is built as
    // segments following the footprint polyline; each segment gets
    // its slice of one continuous high-res canvas (UV offset), so
    // art flows around the curve with no podium poke-through.
    const ledTexture = (
      w: number, h: number,
      draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    ): THREE.Texture | null => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d')!, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    const ledDots = (g: CanvasRenderingContext2D, w: number, h: number): void => {
      g.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 3; y < h; y += 6) for (let x = 3; x < w; x += 6) g.fillRect(x, y, 2, 2);
    };
    const skyline = (
      g: CanvasRenderingContext2D, w: number, h: number,
      base: string, win: string, seed: number,
    ): void => {
      let x = -20;
      for (let i = 0; x < w + 40; i++) {
        const bw = 60 + ((i * 53 + seed) % 110);
        const bh = h * (0.22 + ((i * 37 + seed) % 34) / 100);
        g.fillStyle = base; g.fillRect(x, h - bh, bw, bh);
        g.fillStyle = win;
        for (let wy = h - bh + 14; wy < h - 16; wy += 30)
          for (let wx = x + 9; wx < x + bw - 12; wx += 26)
            if ((wx * 3 + wy + seed) % 3) g.fillRect(wx, wy, 7, 10);
        x += bw + 8;
      }
    };
    // Top screen art: dusk skyline panorama, composed headline.
    const panelArt = (seed: number) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
      const cols = ['#00a8c8','#7ac74f','#ffcf3f','#ff5a8a','#7a4fd0','#00c2a8','#ff7a3c','#2a6fd0'];
      const n = 5;
      for (let i = 0; i < n; i++) {
        const x0 = i * (w / n);
        const grad = g.createLinearGradient(x0, 0, x0 + w / n, h);
        grad.addColorStop(0, cols[(i + seed) % cols.length]!);
        grad.addColorStop(1, cols[(i + seed + 3) % cols.length]!);
        g.fillStyle = grad; g.fillRect(x0, 0, w / n, h);
        g.save(); g.beginPath(); g.rect(x0, 0, w / n, h); g.clip(); g.translate(x0, 0);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        for (let s = 0; s < 7; s++) { g.beginPath(); g.arc(((s * 173 + seed * 61) % 760) + 30, ((s * 97) % 380) + 40, 26 + (s % 3) * 22, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.fillRect(60, h * 0.62, w / n - 180, 26); g.fillRect(60, h * 0.62 + 44, w / n - 300, 20);
        skyline(g, w / n, h, 'rgba(8,14,28,0.55)', '#ffe9b8', seed + i * 11);
        g.restore();
        g.fillStyle = '#05070a'; g.fillRect(x0 - 5, 0, 10, h);
      }
      ledDots(g, w, h);
    };
    const topArt = ledTexture(4096, 512, panelArt(1));
    // Black logo frame band, repeated small Marriott Marquis marks.
    const logoBand = ledTexture(1024, 96, (g, w, h) => {
      g.fillStyle = '#060708'; g.fillRect(0, 0, w, h);
      const x = 250;
      g.strokeStyle = '#d21f2c'; g.lineWidth = 15; g.lineJoin = 'miter';
      g.beginPath();
      g.moveTo(x, 72); g.lineTo(x + 30, 22); g.lineTo(x + 56, 56);
      g.lineTo(x + 82, 22); g.lineTo(x + 112, 72); g.stroke();
      g.fillStyle = '#f4f6f2'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.font = 'bold 40px Arial, sans-serif';
      g.fillText('MARRIOTT', x + 138, 35);
      g.font = '300 36px Arial, sans-serif';
      g.fillText('MARQUIS', x + 138, 73);
    });
    const retailArt = ledTexture(2048, 384, (g, w, h) => {
      g.fillStyle = '#10181f'; g.fillRect(0, 0, w, h);
      const cols = ['#e91e63', '#f5f5f5', '#ffb703', '#38bdf8', '#f5f5f5', '#00c2a8'];
      for (let i = 0; i < 6; i++) {
        const x = i * (w / 6);
        const grad = g.createLinearGradient(x, 0, x, h);
        grad.addColorStop(0, '#2b3a46'); grad.addColorStop(1, '#0d141b');
        g.fillStyle = grad; g.fillRect(x + 8, 86, w / 6 - 16, h - 86);
        g.fillStyle = 'rgba(255,205,130,0.55)';
        g.fillRect(x + 26, 110, w / 6 - 52, 210);
        g.fillStyle = 'rgba(20,26,34,0.75)';
        for (let s = 0; s < 3; s++) g.fillRect(x + 40, 150 + s * 58, w / 6 - 80, 9);
        for (let s = 0; s < 7; s++) g.fillRect(x + 52 + s * 38, 118, 16, 30);
        g.fillStyle = 'rgba(255,255,255,0.20)';
        g.fillRect(x + 26, 110, 60, 210);
        g.fillStyle = cols[i]!; g.fillRect(x + 8, 18, w / 6 - 16, 54);
        g.fillStyle = i % 2 ? '#111' : '#fff'; g.textAlign = 'center';
        g.font = 'bold 40px Arial, sans-serif';
        g.fillText('SHOP', x + w / 12, 58);
        g.fillStyle = '#05070a'; g.fillRect(x, 0, 7, h);
      }
    });
    // Segmented wrap along a footprint polyline. `bands` are
    // [y0, y1, texture] rows; texture slices follow arc length.
    type Pt = [number, number];
    const wrap = (
      tag: string, pts: Pt[],
      bands: [number, number, THREE.Texture | null, string, number?, number?][],
      divisions: number[] = [],
    ): void => {
      const segs: { a: Pt; b: Pt; len: number; start: number }[] = [];
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]!; const b = pts[i + 1]!;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segs.push({ a, b, len, start: total });
        total += len;
      }
      // Black backing shell behind the whole wrap.
      for (const [i, s] of segs.entries()) {
        panel(`${id}-${tag}-back-${i}`, s.a, s.b, 0.3, 25.7, darkMetal, 0.32, 0.55);
      }
      for (const [y0, y1, tex, name, repeatM, offsetFrac] of bands) {
        for (const [i, s] of segs.entries()) {
          const dx = s.b[0] - s.a[0]; const dz = s.b[1] - s.a[1];
          let nx = dz / s.len; let nz = -dx / s.len;
          const mx = (s.a[0] + s.b[0]) / 2; const mz = (s.a[1] + s.b[1]) / 2;
          if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
          let mat: THREE.Material;
          if (tex) {
            const slice = tex.clone();
            const span = repeatM ?? total;
            slice.wrapS = THREE.RepeatWrapping;
            slice.repeat.set(s.len / span, 1);
            slice.offset.set((offsetFrac ?? 0) + s.start / span, 0);
            slice.needsUpdate = true;
            mat = new THREE.MeshBasicMaterial({ map: slice, toneMapped: false });
          } else {
            mat = new THREE.MeshBasicMaterial({ color: 0x10243e, toneMapped: false });
          }
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.len + 0.04, y1 - y0), mat);
          mesh.name = `${id}-${tag}-${name}-${i}`;
          mesh.position.set(mx + nx * 0.66, (y0 + y1) / 2, mz + nz * 0.66);
          mesh.rotation.y = Math.atan2(nx, nz);
          current.add(mesh);
        }
      }
      // Vertical black seams at screen divisions (arc-length m).
      for (const d of divisions) {
        const s = segs.find((q) => d >= q.start && d <= q.start + q.len) ?? segs[segs.length - 1]!;
        const f = (d - s.start) / s.len;
        const px = s.a[0] + (s.b[0] - s.a[0]) * f;
        const pz = s.a[1] + (s.b[1] - s.a[1]) * f;
        const dx = s.b[0] - s.a[0]; const dz = s.b[1] - s.a[1];
        let nx = dz / s.len; let nz = -dx / s.len;
        if ((px - cx) * nx + (pz - cz) * nz < 0) { nx = -nx; nz = -nz; }
        box(`${id}-${tag}-seam-${Math.round(d)}`, 0.55, 8.2, 0.55,
          px + nx * 0.62, 11.3, pz + nz * 0.62, darkMetal, Math.atan2(-dz, dx));
      }
    };
    // East wrap: SE diagonal, curved arc, NE diagonal to 46th.
    const eastPts: Pt[] = [
      [-23.92, -255.73], [-26.74, -267.79], [-30.5, -272.6],
      [-32.85, -274.11], [-30.09, -275.95], [-28.45, -277.83],
      [-27.28, -280.03], [-26.62, -282.43], [-26.5, -284.09],
      [-26.78, -286.56], [-27.6, -288.91], [-28.94, -291.02],
      [-30.71, -292.77], [-32.83, -294.08], [-35.19, -294.87],
      [-38.5, -295.08], [-31.9, -300.92], [-33.01, -305.37],
      [-34.95, -313.18],
    ];
    const eastLen = eastPts.reduce((sum, p, i) =>
      i === 0 ? 0 : sum + Math.hypot(p[0] - eastPts[i - 1]![0], p[1] - eastPts[i - 1]![1]), 0);
    // Lower row: four screens in one 4-up composite texture,
    // black seams at the quarter divisions.
    const lowerComposite = ledTexture(4096, 512, panelArt(4));
    wrap('billboard-east', eastPts, [
      [0.4, 6.7, retailArt, 'retail', 42],
      [6.7, 7.1, null, 'band-low'],
      [7.1, 15.3, lowerComposite, 'lower'],
      [15.3, 15.7, null, 'band-mid'],
      [15.7, 24.7, topArt, 'top'],
      [24.7, 25.6, null, 'band-top'],
    ], [eastLen / 4, eastLen / 2, (3 * eastLen) / 4]);
    // South return to the SE corner seam.
    wrap('billboard-south', [[-44, -253.6], [-32.57, -253.71], [-32.57, -255.74], [-23.92, -255.73]], [
      [0.4, 6.7, retailArt, 'retail', 42],
      [6.7, 7.1, null, 'band-low'],
      [7.1, 15.3, lowerComposite, 'lower', eastLen, 0.72],
      [15.3, 15.7, null, 'band-mid'],
      [15.7, 24.7, topArt, 'top', eastLen, 0.72],
      [24.7, 25.6, null, 'band-top'],
    ], [10]);

    /* ================= drum restaurant ================= */
    part('drum-restaurant');
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 7, 36, 1, false), podiumGlass);
    drum.name = `${id}-drum-glass`;
    drum.position.set(-45, POD + 4.6, -283);
    current.add(drum);
    const drumRoof = new THREE.Mesh(new THREE.CylinderGeometry(10.7, 10.7, 0.7, 36), roofMat);
    drumRoof.name = `${id}-drum-roof`;
    drumRoof.position.set(-45, POD + 8.45, -283);
    current.add(drumRoof);
    const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.4, 1.1, 36), podiumMat);
    drumBase.name = `${id}-drum-base`;
    drumBase.position.set(-45, POD + 1.6, -283);
    current.add(drumBase);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      box(`${id}-drum-mullion-${i}`, 0.22, 7, 0.22,
        -45 + Math.cos(a) * 10.05, POD + 4.6, -283 + Math.sin(a) * 10.05, darkMetal);
      box(`${id}-terrace-post-${i}`, 0.14, 1.1, 0.14,
        -45 + Math.cos(a) * 13.5, POD + 1.7, -283 + Math.sin(a) * 13.5, darkMetal);
    }
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 0.5, 36), roofMat);
    terrace.name = `${id}-drum-terrace`;
    terrace.position.set(-45, POD + 1.05, -283);
    current.add(terrace);
    // Warm interior glow ring inside drum glass.
    const drumGlow = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 4.5, 24, 1, true), warmGlass);
    drumGlow.name = `${id}-drum-glow`;
    drumGlow.position.set(-45, POD + 4.4, -283);
    current.add(drumGlow);

    /* ================= theatre marquee (45th) ================= */
    part('theatre-marquee');
    // Reference: huge white fascia, blue MARQUIS THEATRE letters,
    // perforated soffit projecting over sidewalk, warm glass lobby,
    // poster wall, planters; LED screen above the fascia.
    const fasciaMat = canvasMat(2048, 192, (g, w, h) => {
      g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0a3570'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 118px Arial, sans-serif';
      g.fillText('MARQUIS THEATRE', w / 2, h / 2 + 4);
    }) ?? new THREE.MeshBasicMaterial({ color: 0xeef0f2 });
    const soffitMat = canvasMat(512, 512, (g, w, h) => {
      g.fillStyle = '#cbb98f'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(90,70,40,0.55)';
      for (let y = 8; y < h; y += 18) for (let x = 8; x < w; x += 18) {
        g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
      }
    }, false) ?? warmGlass;
    // LED screen above fascia (generic content).
    const theatreLed = canvasMat(1024, 512, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0d1b2e'); grad.addColorStop(1, '#274b73');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5d98b';
      for (let i = 0; i < 140; i++) g.fillRect((i * 67) % w, (i * 41) % (h * 0.55), 3, 3);
      g.fillStyle = '#081120';
      let x = 0;
      for (let i = 0; x < w; i++) {
        const bw = 46 + (i * 37) % 70; const bh = 120 + (i * 83) % 220;
        g.fillRect(x, h - bh, bw, bh);
        g.fillStyle = '#ffd98a';
        for (let wy = h - bh + 16; wy < h - 18; wy += 26)
          for (let wx = x + 8; wx < x + bw - 10; wx += 18)
            if ((wx + wy) % 3) g.fillRect(wx, wy, 7, 10);
        g.fillStyle = '#081120'; x += bw + 6;
      }
      g.strokeStyle = '#05070a'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
    }) ?? screenMat('#0d1b2e', '#274b73');
    panel(`${id}-theatre-led`, [-96, -252.6], [-60, -252.6], 10.2, 19.5,
      theatreLed, 0.9, 0.8);
    box(`${id}-theatre-led-frame`, 37, 0.5, 1.1, -78, 19.75, -251.7, darkMetal);
    // White fascia + projecting soffit canopy.
    box(`${id}-marquee-fascia`, 38, 3.1, 0.7, -78, 8.55, -246.9, fasciaMat);
    box(`${id}-marquee-canopy`, 38, 0.55, 6.8, -78, 6.85, -250.1, darkMetal);
    box(`${id}-marquee-soffit`, 37.6, 0.22, 6.5, -78, 6.52, -250.1, soffitMat);
    for (let i = 0; i < 16; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
      bulb.name = `${id}-marquee-downlight-${i}`;
      bulb.position.set(-95 + i * 2.27, 6.32, -248.2);
      current.add(bulb);
    }
    // Warm glass lobby, doors, poster wall, planters.
    panel(`${id}-theatre-lobby`, [-96, -253.6], [-60, -253.6], 0.4, 6.4, warmGlass, 0.5, 0.3);
    for (let i = 0; i < 13; i++) {
      box(`${id}-theatre-mullion-${i}`, 0.16, 6.0, 0.16, -95 + i * 2.9, 3.4, -252.9, darkMetal);
    }
    for (let i = 0; i < 6; i++) {
      box(`${id}-theatre-door-${i}`, 1.8, 3.9, 0.28, -92 + i * 3.1, 1.95, -252.85, coolGlass);
      box(`${id}-theatre-door-frame-${i}`, 2.0, 0.25, 0.34, -92 + i * 3.1, 4.0, -252.85, darkMetal);
    }
    for (let i = 0; i < 3; i++) {
      box(`${id}-poster-case-${i}`, 3.0, 4.6, 0.3, -70 + i * 4.2, 2.7, -252.8,
        screenMat(i % 2 ? '#1a2433' : '#33241a', '#5a7a9a'));
      box(`${id}-poster-frame-${i}`, 3.3, 0.25, 0.36, -70 + i * 4.2, 5.1, -252.8, darkMetal);
    }
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x2e4a2c, roughness: 0.95, emissive: 0x14240f, emissiveIntensity: 0.6 });
    for (const px of [-97.5, -58.5]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 1.0, 14), roofMat);
      pot.name = `${id}-planter-pot-${px}`;
      pot.position.set(px, 0.5, -248.6);
      current.add(pot);
      const shrub = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.6, 10), planterMat);
      shrub.name = `${id}-planter-shrub-${px}`;
      shrub.position.set(px, 2.2, -248.6);
      current.add(shrub);
    }

    /* ================= hotel entrance ================= */
    part('hotel-entrance');
    // Reference: projecting BLACK box sign (red M, white
    // MARRIOTT [MARQUIS]), deep warm bulb soffit, round concrete
    // columns, conical bollards, red totem, revolving doors.
    const entranceSign = canvasMat(2048, 320, (g, w, h) => {
      g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4;
      g.strokeRect(26, 26, w - 52, h - 52);
      // red Marriott M
      g.strokeStyle = '#d21f2c'; g.lineWidth = 52; g.lineJoin = 'miter'; g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(300, 238); g.lineTo(380, 66); g.lineTo(455, 172);
      g.lineTo(530, 66); g.lineTo(610, 238); g.stroke();
      g.fillStyle = '#f4f6f2'; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = '300 104px Arial, sans-serif';
      g.fillText('MARRIOTT', 680, 168);
      g.strokeStyle = '#f4f6f2'; g.lineWidth = 5;
      g.strokeRect(1290, 105, 560, 126);
      g.font = '300 96px Arial, sans-serif';
      g.fillText('MARQUIS', 1335, 172);
    }) ?? new THREE.MeshBasicMaterial({ color: 0x0c0d0f });
    const blackMetal = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4, metalness: 0.6, emissive: 0x050607, emissiveIntensity: 0.8 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xb9c2c9, roughness: 0.25, metalness: 0.85, emissive: 0x3a4148, emissiveIntensity: 0.6 });
    // Projecting sign box + canopy slab + warm soffit.
    box(`${id}-entrance-sign-box`, 27, 3.4, 7.6, -122, 9.1, -249.8, blackMetal);
    box(`${id}-entrance-sign-face`, 26.6, 3.1, 0.35, -122, 9.1, -245.85, entranceSign);
    box(`${id}-entrance-canopy`, 29, 0.6, 8.6, -122, 7.15, -249.4, blackMetal);
    const warmSoffit = new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 0.7, emissive: 0xff9d3c, emissiveIntensity: 0.95 });
    box(`${id}-entrance-soffit`, 28.4, 0.25, 8.0, -122, 6.8, -249.4, warmSoffit);
    for (let r = 0; r < 3; r++) {
      box(`${id}-soffit-panel-${r}`, 27, 0.18, 1.9, -122, 6.62, -252.2 + r * 2.7, warmSoffit);
      for (let i = 0; i < 22; i++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
        bulb.name = `${id}-soffit-bulb-${r}-${i}`;
        bulb.position.set(-134.5 + i * 1.19, 6.48, -252.2 + r * 2.7);
        current.add(bulb);
      }
    }
    // Round concrete columns + angled supports.
    const columnMat = new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 0.85, emissive: 0x38332c, emissiveIntensity: 0.65 });
    for (const px of [-134, -122, -110]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 7.0, 18), columnMat);
      col.name = `${id}-entrance-column-${px}`;
      col.position.set(px, 3.5, -250.6);
      current.add(col);
    }
    // Glass front, revolving doors, swing doors.
    panel(`${id}-entrance-glass`, [-137, -253.6], [-107, -253.6], 0.4, 6.6, warmGlass, 0.55, 0.3);
    for (let i = 0; i < 11; i++) {
      box(`${id}-entrance-mullion-${i}`, 0.18, 6.2, 0.18, -136 + i * 2.9, 3.5, -252.85, chrome);
    }
    box(`${id}-entrance-transom`, 30, 0.3, 0.3, -122, 6.35, -252.85, chrome);
    box(`${id}-lobby-backwall`, 26, 4.6, 0.25, -122, 2.6, -253.45, warmGlass);
    for (const px of [-128, -118]) {
      const drumDoor = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 3.9, 20, 1, true), podiumGlass);
      drumDoor.name = `${id}-revolving-door-${px}`;
      drumDoor.position.set(px, 1.95, -252.4);
      current.add(drumDoor);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.35, 20), chrome);
      cap.name = `${id}-revolving-cap-${px}`;
      cap.position.set(px, 4.05, -252.4);
      current.add(cap);
      box(`${id}-revolving-wing-${px}`, 3.6, 3.8, 0.12, px, 1.9, -252.4, chrome, 0.6);
      box(`${id}-revolving-wing2-${px}`, 3.6, 3.8, 0.12, px, 1.9, -252.4, chrome, 0.6 + Math.PI / 2);
    }
    for (let i = 0; i < 4; i++) {
      box(`${id}-entrance-door-${i}`, 1.9, 4.0, 0.28, -135 + i * 2.6 + (i > 1 ? 14.5 : 0), 2.0, -252.8, coolGlass);
    }
    // Pink directory totem + red hotel-entrance totem.
    const directory = canvasMat(384, 1024, (g, w, h) => {
      g.fillStyle = '#e91e63'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.textAlign = 'left';
      g.font = 'bold 44px Arial, sans-serif';
      g.fillText('MARRIOTT', 28, 70); g.fillText('MARQUIS', 28, 122);
      g.font = '36px Arial, sans-serif'; g.fillText('NEW YORK', 28, 172);
      g.font = '34px Arial, sans-serif';
      ['Hotel Lobby', 'Marquis Theatre', 'The View', 'Restaurant', 'Ballroom'].forEach((s, i) => {
        g.fillText(s, 28, 300 + i * 130);
        g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(28, 340 + i * 130); g.lineTo(w - 28, 340 + i * 130); g.stroke();
      });
    }) ?? redMat;
    box(`${id}-directory-totem`, 1.7, 4.4, 0.45, -138.5, 2.2, -250.8, directory);
    box(`${id}-directory-base`, 1.9, 0.4, 0.7, -138.5, 0.2, -250.8, chrome);
    const hotelTotem = textMat('#d21f2c', '#ffffff', ['Hotel', 'Entrance']);
    box(`${id}-hotel-totem`, 1.5, 3.2, 0.5, -106.5, 1.6, -249.6, hotelTotem);
    // Conical concrete bollards along driveway edge.
    for (let i = 0; i < 6; i++) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.25, 14), columnMat);
      bol.name = `${id}-bollard-${i}`;
      bol.position.set(-135 + i * 5.2, 0.58, -246.2);
      current.add(bol);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.4, 14), columnMat);
      tip.name = `${id}-bollard-tip-${i}`;
      tip.position.set(-135 + i * 5.2, 1.32, -246.2);
      current.add(tip);
    }
    // North (46th) entrance: smaller black sign + canopy + doors.
    box(`${id}-north-sign-box`, 20, 2.6, 5.5, -117, 8.2, -315.6, blackMetal);
    box(`${id}-north-sign-face`, 19.6, 2.3, 0.35, -117, 8.2, -318.5, entranceSign);
    box(`${id}-north-canopy`, 22, 0.5, 6.5, -117, 6.6, -316.2, blackMetal);
    box(`${id}-north-soffit`, 21.4, 0.22, 6.0, -117, 6.3, -316.2, warmSoffit);
    panel(`${id}-north-glass`, [-128, -313.1], [-106, -313.1], 0.4, 6.2, warmGlass, 0.55, 0.3);
    for (let i = 0; i < 4; i++) {
      box(`${id}-north-door-${i}`, 2.0, 4.0, 0.28, -125 + i * 5.4, 2.0, -313.85, coolGlass);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 6.6, 16), columnMat);
      col.name = `${id}-north-column-${i}`;
      col.position.set(-126 + i * 6, 3.3, -317.4);
      current.add(col);
    }

    /* ================= blade signs ================= */
    part('blade-signs');
    const blade = canvasMat(256, 1280, (g, w, h) => {
      g.fillStyle = '#c01622'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, w, 150);
      g.strokeStyle = '#d21f2c'; g.lineWidth = 26; g.lineJoin = 'miter';
      g.beginPath(); g.moveTo(62, 118); g.lineTo(98, 36); g.lineTo(128, 86);
      g.lineTo(158, 36); g.lineTo(194, 118); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(w / 2 - 34, h / 2 + 40); g.rotate(Math.PI / 2);
      g.font = 'bold 74px Arial, sans-serif';
      g.fillText('MARRIOTT MARQUIS', 0, 0);
      g.restore();
      g.save(); g.translate(w / 2 + 52, h / 2 + 40); g.rotate(Math.PI / 2);
      g.font = 'bold 58px Arial, sans-serif';
      g.fillText('NEW YORK', 0, 0);
      g.restore();
      g.beginPath(); g.arc(w / 2, h - 105, 72, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c01622'; g.font = 'bold 104px Arial, sans-serif';
      g.fillText('P', w / 2, h - 98);
    }) ?? redMat;
    box(`${id}-blade-45th`, 0.7, 19, 3.4, -52, 14.5, -251.6, blade);
    box(`${id}-blade-broadway`, 3.4, 19, 0.7, -25.5, 14.5, -262, blade);
    box(`${id}-blade-arm-45th`, 0.3, 0.3, 2.6, -52, 23.2, -252.8, darkMetal);
    box(`${id}-blade-arm-broadway`, 2.6, 0.3, 0.3, -27.2, 23.2, -262, darkMetal);

    /* ================= wings ================= */
    const wing = (
      partName: string, z0: number, z1: number, tag: string,
    ): void => {
      part(partName);
      const x0 = -148; const x1 = -38;
      // Core slab in window-band texture.
      box(`${id}-${tag}-slab`, x1 - x0, WING_TOP - POD, z1 - z0,
        (x0 + x1) / 2, (POD + WING_TOP) / 2, (z0 + z1) / 2, bandMat);
      // Blank concrete end walls east + west, proud of slab.
      box(`${id}-${tag}-end-east`, 1.2, WING_TOP - POD, (z1 - z0) + 0.8,
        x1 + 0.4, (POD + WING_TOP) / 2, (z0 + z1) / 2, concreteMat);
      box(`${id}-${tag}-end-west`, 1.2, WING_TOP - POD, (z1 - z0) + 0.8,
        x0 - 0.4, (POD + WING_TOP) / 2, (z0 + z1) / 2, concreteMat);
      // Vertical slit window in east end wall.
      box(`${id}-${tag}-slit`, 0.35, WING_TOP - POD - 18, 1.1,
        x1 + 1.05, (POD + WING_TOP) / 2, (z0 + z1) / 2, coolGlass);
      // Light frame around inset window field (TurboSquid ref):
      // wide corner piers, blank band below parapet + above podium.
      for (const z of [z0 - 0.25, z1 + 0.25]) {
        box(`${id}-${tag}-pier-e-${z}`, 6, WING_TOP - POD, 0.9, x1 - 3, (POD + WING_TOP) / 2, z, concreteMat);
        box(`${id}-${tag}-pier-w-${z}`, 6, WING_TOP - POD, 0.9, x0 + 3, (POD + WING_TOP) / 2, z, concreteMat);
        box(`${id}-${tag}-frame-top-${z}`, x1 - x0, 7, 0.85, (x0 + x1) / 2, WING_TOP - 3.5, z, concreteMat);
        box(`${id}-${tag}-frame-bottom-${z}`, x1 - x0, 9, 0.85, (x0 + x1) / 2, POD + 4.5, z, concreteMat);
      }
      // Parapet cap.
      box(`${id}-${tag}-parapet`, (x1 - x0) + 1.6, 1.1, (z1 - z0) + 1.2,
        (x0 + x1) / 2, WING_TOP + 0.55, (z0 + z1) / 2, concreteMat);
    };
    wing('south-wing', -272, -254.5, 'south');
    wing('north-wing', -312, -294.5, 'north');

    /* ================= atrium core ================= */
    part('atrium-core');
    // Recessed glass elevator core in east notch between wings.
    box(`${id}-elevator-core`, 10, WING_TOP - POD - 6, 20,
      -68, (POD + WING_TOP - 6) / 2, -283.5, bandMat);
    for (let i = 0; i < 6; i++) {
      box(`${id}-core-mullion-${i}`, 0.35, WING_TOP - POD - 6, 0.35,
        -62.8, (POD + WING_TOP - 6) / 2, -290 + i * 2.7, darkMetal);
    }
    // Balcony stacks protruding east between wings (reference):
    // each level set back by a DIFFERENT amount from the wing
    // end-wall plane (x=-37), per cross-section + TurboSquid
    // east views: lower nearly flush, upper recessed ~8 m more,
    // top recessed ~15 m more again (deep in the notch).
    // Width: each volume spans the FULL width between the wing
    // inner faces (south z=-272, north z=-294.5; 22.5 m gap,
    // centre z=-283.25) per TurboSquid front/east views, with
    // 0.5 m embed into each wing so no slot shows at the sides.
    const STACK_W = 23.5;
    const STACK_Z = -283.25;
    const stack = (tag: string, y0: number, y1: number, setback: number): void => {
      const dx = -(setback - 1.5); // shift west from old uniform front
      box(`${id}-atrium-stack-${tag}`, 14, y1 - y0, STACK_W,
        -51 + dx, (y0 + y1) / 2, STACK_Z, bandMat);
      const stackMat = (bandMat as THREE.MeshStandardMaterial).clone();
      if (stackMat.map) {
        stackMat.map = stackMat.map.clone();
        stackMat.map.repeat.set(1.2 * STACK_W / 19, Math.max(4, (y1 - y0) / 3.1));
        stackMat.map.needsUpdate = true;
      }
      const curve = new THREE.Mesh(
        new THREE.CylinderGeometry(9.5, 9.5, y1 - y0, 20, 1, false, -Math.PI / 2, Math.PI),
        stackMat,
      );
      curve.name = `${id}-atrium-stack-${tag}-curve`;
      curve.position.set(-48 + dx, (y0 + y1) / 2, STACK_Z);
      curve.rotation.y = Math.PI / 2;
      // Elliptical widen: local x maps to world z, so scaling it
      // stretches the curve wing-to-wing without moving its
      // east front (setback) or deepening the bulge.
      curve.scale.x = STACK_W / 19;
      current.add(curve);
      for (let y = y0 + 3.1; y < y1; y += 3.1) {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(9.62, 9.62, 0.55, 20, 1, true, -Math.PI / 2, Math.PI),
          concreteMat,
        );
        ring.name = `${id}-atrium-stack-${tag}-ring-${Math.round(y)}`;
        ring.position.set(-48 + dx, y, STACK_Z);
        ring.rotation.y = Math.PI / 2;
        ring.scale.x = (STACK_W + 0.24) / (2 * 9.62);
        current.add(ring);
      }
      for (let y = y0 + 9; y < y1; y += 9.3) {
        box(`${id}-atrium-stack-${tag}-slab-${Math.round(y)}`, 15.5, 0.7, STACK_W + 0.5,
          -50.5 + dx, y, STACK_Z, concreteMat);
      }
      // Barrel-glass top: semicircle profile in the east-west
      // section (reference section), axis north-south, embedded
      // so only the upper half shows above the stack cap line.
      const vault = new THREE.Mesh(
        // Upper half only (theta pi/2..3pi/2 before rotation).
        new THREE.CylinderGeometry(5.5, 5.5, STACK_W, 20, 1, false, Math.PI / 2, Math.PI),
        coolGlass,
      );
      vault.name = `${id}-atrium-stack-${tag}-vault`;
      vault.position.set(-50 + dx, y1 - 1.5, STACK_Z);
      vault.rotation.x = Math.PI / 2;
      current.add(vault);
      box(`${id}-atrium-stack-${tag}-cap`, 15.5, 0.9, STACK_W + 0.5,
        -50.5 + dx, y1 + 0.45, STACK_Z, concreteMat);
    };
    for (const [i, cy] of [48, 82, 116, 142].entries()) {
      const cab = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.6, 14), podiumGlass);
      cab.name = `${id}-elevator-cab-${i}`;
      cab.position.set(-61.5, cy, -283.5 + (i % 2 ? 4 : -4));
      current.add(cab);
    }
    stack('lower', 50, 76, 3);
    stack('upper', 90, 116, 11);
    stack('top', 130, 150, 21);
    // West atrium end wall (blank) + slit.
    box(`${id}-atrium-west-wall`, 1.2, WING_TOP - POD, 22, -147, (POD + WING_TOP) / 2, -283.5, concreteMat);
    box(`${id}-atrium-west-slit`, 0.35, WING_TOP - POD - 24, 1.1, -147.7, (POD + WING_TOP) / 2, -283.5, coolGlass);

    /* ================= crown: penthouse + The View drum ================= */
    part('crown-view');
    // Reference aerial/east/west: NO sail fins. Flat wing roofs;
    // a rectangular penthouse block spans between the wings
    // west-of-centre, topped by the circular revolving-restaurant
    // drum (The View) with a pale disc roof at recorded height.
    // Penthouse: glass band (top floors) over concrete base,
    // seated on both wing roofs, bridging the atrium.
    box(`${id}-penthouse-base`, 48, 3.2, 37, -108, WING_TOP + 1.6, -283.5, concreteMat);
    box(`${id}-view-band`, 46, 6.2, 35, -108, WING_TOP + 6.2, -283.5, bandMat);
    for (let i = 0; i < 11; i++) {
      box(`${id}-view-mullion-s${i}`, 0.3, 4.6, 0.3, -129 + i * 4.2, WING_TOP + 5.5, -265.8, darkMetal);
      box(`${id}-view-mullion-n${i}`, 0.3, 4.6, 0.3, -129 + i * 4.2, WING_TOP + 5.5, -301.2, darkMetal);
      box(`${id}-view-mullion-e${i}`, 0.3, 4.6, 0.3, -84.8, WING_TOP + 5.5, -299 + i * 3.1, darkMetal);
      box(`${id}-view-mullion-w${i}`, 0.3, 4.6, 0.3, -131.2, WING_TOP + 5.5, -299 + i * 3.1, darkMetal);
    }
    box(`${id}-penthouse-roof`, 48.5, 0.55, 37.5, -108, WING_TOP + 9.55, -283.5, roofMat);
    // Circular View drum: glass ring, mullions, pale disc roof.
    const viewDrum = new THREE.Mesh(new THREE.CylinderGeometry(13.4, 13.4, 4.4, 40), new THREE.MeshStandardMaterial({ color: 0xd9d9d4, roughness: 0.7, emissive: 0x666660, emissiveIntensity: 0.7 }));
    viewDrum.name = `${id}-view-drum-glass`;
    viewDrum.position.set(-108, H - 2.9, -283.5);
    current.add(viewDrum);
    const viewGlow = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 11.8, 2.6, 32, 1, true), warmGlass);
    viewGlow.name = `${id}-view-drum-glow`;
    viewGlow.position.set(-108, H - 2.6, -283.5);
    current.add(viewGlow);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      box(`${id}-view-drum-mullion-${i}`, 0.28, 3.9, 0.28,
        -108 + Math.cos(a) * 13.45, H - 2.9, -283.5 + Math.sin(a) * 13.45, darkMetal);
    }
    const viewRoof = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.2, 0.85, 40),
      new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.8, emissive: 0x55504a, emissiveIntensity: 0.7 }));
    viewRoof.name = `${id}-view-drum-roof`;
    viewRoof.position.set(-108, H - 0.45, -283.5);
    current.add(viewRoof);
    const viewCap = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.7, 20), roofMat);
    viewCap.name = `${id}-view-drum-cap`;
    viewCap.position.set(-108, H + 0.3, -283.5);
    current.add(viewCap);

    /* ================= roof plant ================= */
    part('roof-plant');
    // Wing roof decks (grey, inset inside parapets) + rows of
    // small HVAC units on the east halves, per aerial reference.
    for (const [tag, zc] of [['s', -263.25], ['n', -303.25]] as const) {
      box(`${id}-roof-deck-${tag}`, 106, 0.35, 15.5, -93, WING_TOP + 1.25, zc, roofMat);
      for (let i = 0; i < 7; i++) {
        box(`${id}-hvac-${tag}${i}`, 4.2, 1.5, 3.2, -78 + i * 6.2, WING_TOP + 2.15, zc - 3.4, roofMat);
        box(`${id}-hvac2-${tag}${i}`, 4.2, 1.5, 3.2, -78 + i * 6.2, WING_TOP + 2.15, zc + 3.4, roofMat);
      }
      box(`${id}-bulkhead-${tag}`, 16, 2.8, 9, -138, WING_TOP + 2.5, zc, roofMat);
      box(`${id}-bulkhead-cap-${tag}`, 16.6, 0.4, 9.6, -138, WING_TOP + 4.05, zc, concreteMat);
    }
    box(`${id}-vent`, 2, 2.4, 2, -120, WING_TOP + 2.3, -263, roofMat);
    // Short mast on west bulkhead, clear of the View drum.
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 7, 8), darkMetal);
    mast.name = `${id}-antenna`;
    mast.position.set(-138, WING_TOP + 7.5, -263);
    current.add(mast);
  }
}
