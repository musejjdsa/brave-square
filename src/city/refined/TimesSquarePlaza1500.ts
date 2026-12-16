import * as THREE from 'three';
import { SceneComponent } from '../../core/SceneComponent.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * 1500 Broadway (Times Square Plaza), refined per
 * docs/building-refinement.md — replaces the single extrusion.
 * Modelling agent: look up reference images from multiple angles
 * before editing; model as in real life; edit only this file;
 * keep location anchors (footprint x32-80, z-156..-94, roof
 * 125.6 m recorded, 33 floors, built 1972).
 *
 * Researched form (accessed 2026-12-16): dark reflective glass
 * slab tower over a ~6-storey podium filling the lot. Podium
 * carries the identity: huge curved/wavy LED screen wrapping the
 * Broadway corner, pair of news tickers below, large flat
 * billboards on the podium roof, glass-fronted former studio at
 * the base, light entrance panel with vertical "1500" numerals.
 * ABC/Good Morning America (1999-2025) and Nasdaq (to summer
 * 2025) are FORMER tenants; no verified replacement anchor as of
 * Dec 2026, so screens carry generic LED content only.
 *
 * REFINEMENT-GAPS (grep REFINEMENT-GAPS for later work):
 * - east/SE elevations darker than west (sun side)
 * - curved screen is segmented arc, not true wavy surface
 * - studio interior is suggestion only
 * - retail tenant signs omitted (unverified currency)
 * - tower massing simplified vs real podium/tower junction
 * - generic screen art (accepted for now)
 */
export class TimesSquarePlaza1500 extends SceneComponent {
  readonly record: BuildingRecord;

  constructor(record: BuildingRecord, _options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    const H = record.heightM; // 125.6
    const outer = record.footprint[0]!.outer;
    const cx = 56;
    const cz = -125;
    const id = record.id;

    /* ---------- canvas texture helpers (Node-guarded) ---------- */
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
      tex.anisotropy = 4;
      return basic
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.25, emissive: 0x2a3942, emissiveIntensity: 0.55, emissiveMap: tex });
    };

    // Dark curtain glass: near-black blue-grey, fine mullions,
    // seeded lit panes. Extrude UVs are shape metres, so the
    // texture repeats every ~12 m via repeat set on material map.
    const glassMat = ((): THREE.Material => {
      const m = canvasMat(256, 256, (g) => {
        g.fillStyle = '#1a242c'; g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) {
          const lit = (x * 11 + y * 17) % 9 === 0;
          g.fillStyle = lit ? '#7d929e' : ((x + y) % 3 === 0 ? '#3d5563' : '#2c404c');
          g.fillRect(x * 43 + 2, y * 64 + 2, 39, 60);
          g.fillStyle = 'rgba(180,210,230,0.10)';
          g.fillRect(x * 43 + 2, y * 64 + 2, 39, 14);
        }
        g.strokeStyle = '#05080a'; g.lineWidth = 3;
        for (let x = 0; x <= 6; x++) { g.beginPath(); g.moveTo(x * 43, 0); g.lineTo(x * 43, 256); g.stroke(); }
        for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, y * 64); g.lineTo(256, y * 64); g.stroke(); }
      }, false);
      const map = (m as THREE.MeshStandardMaterial | null)?.map;
      if (map) map.repeat.set(0.06, 0.06);
      return m ?? new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.25, metalness: 0.4 });
    })();
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x3d4146, roughness: 0.6, metalness: 0.2, emissive: 0x22262a, emissiveIntensity: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.8, emissive: 0x3a3833, emissiveIntensity: 0.55 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2e343a, roughness: 0.5, metalness: 0.6, emissive: 0x14181c, emissiveIntensity: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b7177, roughness: 0.9, emissive: 0x383d41, emissiveIntensity: 0.8 });
    const warmGlass = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.2, metalness: 0.2, emissive: 0xffb36b, emissiveIntensity: 0.55, transparent: true, opacity: 0.92 });
    const coolGlass = new THREE.MeshStandardMaterial({ color: 0x39505e, roughness: 0.15, metalness: 0.4, emissive: 0x1c303c, emissiveIntensity: 0.7 });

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
      x: number, y: number, z: number, material: THREE.Material,
      ry = 0,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      current.add(mesh);
      return mesh;
    };

    // Prism from a polygon (world x,z), extruded y0..y1.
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
    const scaled = (s: number): [number, number][] =>
      outer.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s] as [number, number]);

    // Facade panel between two footprint points, offset outward.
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

    // Generic LED screen art (no tenant/ad copy).
    const screenMat = (c1: string, c2: string, label = '', plain = false): THREE.Material =>
      canvasMat(512, 256, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, c1); grad.addColorStop(1, c2);
        g.fillStyle = grad; g.fillRect(0, 0, w, h);
        if (!plain) { g.fillStyle = 'rgba(255,255,255,0.20)';
        g.beginPath(); g.arc(w * 0.28, h * 0.42, h * 0.34, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillRect(w * 0.55, h * 0.30, w * 0.36, h * 0.10);
        g.fillRect(w * 0.55, h * 0.48, w * 0.27, h * 0.08); }
        if (label) {
          g.fillStyle = '#ffffff';
          g.font = `bold ${Math.round(h * Math.min(0.20, 3.4 / label.length))}px Arial, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(label, w / 2, h / 2);
        }
        g.strokeStyle = '#05070a'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
      }) ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(c1) });

    const tickerMat = (bg: string, fg: string, text: string): THREE.Material =>
      canvasMat(1024, 64, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg;
        g.font = `bold ${Math.round(h * 0.58)}px Arial, sans-serif`;
        g.textBaseline = 'middle';
        g.fillText(text, 16, h / 2 + 2);
      }) ?? new THREE.MeshBasicMaterial({ color: new THREE.Color(bg) });

    /* ================= podium base ================= */
    part('podium-base');
    prism(`${id}-podium`, scaled(1.0), 0, 21, podiumMat);
    prism(`${id}-podium-cornice`, scaled(1.012), 21, 21.7, darkMetal);
    // Podium stone piers along south + east street walls.
    for (let i = 0; i < 9; i++) {
      box(`${id}-podium-pier-s${i}`, 0.7, 21, 0.7, 48 + i * 3.6, 10.5, -93.9, stoneMat);
    }
    for (let i = 0; i < 12; i++) {
      box(`${id}-podium-pier-e${i}`, 0.7, 21, 0.7, 80.4, 10.5, -150 + i * 4.6, stoneMat);
    }
    // Podium upper window bands (floors above studio).
    panel(`${id}-podium-band-s`, [47, -94.3], [80, -94.4], 13.5, 19.5, coolGlass, 0.35, 0.3);
    panel(`${id}-podium-band-e`, [80.5, -150], [80.6, -100], 13.5, 19.5, coolGlass, 0.35, 0.3);
    panel(`${id}-podium-band-n`, [38, -155.7], [72, -155.85], 13.5, 19.5, coolGlass, 0.35, 0.3);

    /* ================= studio glass / ground floor ================= */
    part('studio-glass');
    // Warm glazed studio wrapping west diagonal + south-west.
    panel(`${id}-studio-west`, [34.5, -150], [45.5, -114], 0.4, 7.5, warmGlass, 0.45, 0.35);
    panel(`${id}-studio-south`, [47, -94.3], [66, -94.35], 0.4, 7.5, warmGlass, 0.45, 0.35);
    panel(`${id}-studio-north`, [39, -155.7], [58, -155.8], 0.4, 7.5, warmGlass, 0.45, 0.35);
    // Mullions along studio glass.
    const mullions = (from: [number, number], to: [number, number], n: number, tag: string): void => {
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = from[0] + (to[0] - from[0]) * t;
        const z = from[1] + (to[1] - from[1]) * t;
        const ang = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
        box(`${id}-studio-mullion-${tag}${i}`, 0.18, 7.5, 0.5, x, 3.95, z, darkMetal, ang);
      }
    };
    mullions([34.2, -150.5], [45.2, -114.5], 10, 'w');
    mullions([47, -93.8], [66, -93.85], 8, 's');
    // Interior suggestion: counter + back wall glow behind west glass.
    box(`${id}-studio-counter`, 10, 1.1, 1.2, 46, 0.95, -130, stoneMat, Math.atan2(36, 11));
    box(`${id}-studio-backwall`, 14, 6.5, 0.4, 52, 3.6, -128, warmGlass, Math.atan2(36, 11));
    // Recessed doors south + west.
    for (let i = 0; i < 3; i++) {
      box(`${id}-door-s${i}`, 1.6, 3.4, 0.25, 52 + i * 2.2, 1.7, -93.75, darkMetal);
    }
    box(`${id}-door-w`, 2.2, 3.4, 0.25, 38.6, 1.7, -138, darkMetal, Math.atan2(36, 11));

    /* ================= curved LED screen (unique portion) ================= */
    part('curved-screen');
    // Wavy wraparound screen on the Broadway (NW) corner: arc of
    // segments, radius undulating, y 9..20.5.
    const arcC: [number, number] = [52, -138];
    const segN = 14;
    const curvedMats = [screenMat('#0b2f6e', '#1565c0', '', true), screenMat('#123f8f', '#1e88e5', '', true), screenMat('#0a2a5e', '#0277bd', '', true)];
    for (let i = 0; i < segN; i++) {
      const a0 = Math.PI * (0.52 + (i / segN) * 0.78); // west -> north-west -> north
      const a1 = Math.PI * (0.52 + ((i + 1) / segN) * 0.78);
      const r = (a: number): number => 19.5 + Math.sin(a * 5.2) * 1.15;
      const p0: [number, number] = [arcC[0] + Math.cos(a0) * r(a0), arcC[1] + Math.sin(a0) * r(a0) * -1];
      const p1: [number, number] = [arcC[0] + Math.cos(a1) * r(a1), arcC[1] + Math.sin(a1) * r(a1) * -1];
      panel(`${id}-curved-seg-${i}`, p0, p1, 8.9, 20.6, curvedMats[i % 3]!, 0.35, 0.55);
      // Support strut behind each segment down to podium roof line.
      const mx = (p0[0] + p1[0]) / 2; const mz = (p0[1] + p1[1]) / 2;
      box(`${id}-curved-strut-${i}`, 0.28, 9.2, 0.28,
        mx + (cx - mx) * 0.06, 4.6 + 4.6, mz + (cz - mz) * 0.06, darkMetal);
    }
    // Screen top/bottom rails following the arc.
    for (let i = 0; i < segN; i++) {
      const a0 = Math.PI * (0.52 + (i / segN) * 0.78);
      const a1 = Math.PI * (0.52 + ((i + 1) / segN) * 0.78);
      const r = (a: number): number => 19.5 + Math.sin(a * 5.2) * 1.15;
      const p0: [number, number] = [arcC[0] + Math.cos(a0) * r(a0), arcC[1] - Math.sin(a0) * r(a0)];
      const p1: [number, number] = [arcC[0] + Math.cos(a1) * r(a1), arcC[1] - Math.sin(a1) * r(a1)];
      panel(`${id}-curved-rail-top-${i}`, p0, p1, 20.4, 20.85, darkMetal, 0.35, 0.7);
      panel(`${id}-curved-rail-bot-${i}`, p0, p1, 8.75, 9.2, darkMetal, 0.35, 0.7);
    }

    /* ================= tickers ================= */
    part('tickers');
    const tick1 = tickerMat('#0a1626', '#7fd4ff', 'TIMES SQUARE  •  1500 BROADWAY  •  TIMES SQUARE  •  1500 BROADWAY  •');
    const tick2 = tickerMat('#1a0505', '#ff5a4e', 'WELCOME TO TIMES SQUARE  •  WELCOME TO TIMES SQUARE  •');
    for (let i = 0; i < segN; i++) {
      const a0 = Math.PI * (0.52 + (i / segN) * 0.78);
      const a1 = Math.PI * (0.52 + ((i + 1) / segN) * 0.78);
      const r = (a: number): number => 19.9 + Math.sin(a * 5.2) * 1.15;
      const p0: [number, number] = [arcC[0] + Math.cos(a0) * r(a0), arcC[1] - Math.sin(a0) * r(a0)];
      const p1: [number, number] = [arcC[0] + Math.cos(a1) * r(a1), arcC[1] - Math.sin(a1) * r(a1)];
      panel(`${id}-ticker-upper-${i}`, p0, p1, 7.7, 8.65, tick1, 0.4, 0.4);
      panel(`${id}-ticker-lower-${i}`, p0, p1, 6.7, 7.6, tick2, 0.4, 0.4);
    }
    panel(`${id}-ticker-south`, [47, -94.3], [72, -94.35], 7.7, 8.65, tick1, 0.5, 0.4);

    /* ================= podium-roof billboards ================= */
    part('podium-screens');
    // Large flat screens standing on podium roof before the tower.
    const bill = (
      name: string, from: [number, number], to: [number, number],
      y0: number, y1: number, mat: THREE.Material,
    ): void => {
      panel(name, from, to, y0, y1, mat, 0.6, 0.7);
      panel(`${name}-frame`, from, to, y1, y1 + 0.5, darkMetal, 0.6, 0.9);
      const mx = (from[0] + to[0]) / 2; const mz = (from[1] + to[1]) / 2;
      box(`${name}-leg-l`, 0.55, y0 - 21, 0.55, from[0] + (mx - from[0]) * 0.25, (21 + y0) / 2, from[1] + (mz - from[1]) * 0.25, darkMetal);
      box(`${name}-leg-r`, 0.55, y0 - 21, 0.55, to[0] + (mx - to[0]) * 0.25, (21 + y0) / 2, to[1] + (mz - to[1]) * 0.25, darkMetal);
    };
    bill(`${id}-billboard-west`, [36, -146], [44, -116], 23, 36, screenMat('#e65100', '#ffb300'));
    bill(`${id}-billboard-north`, [40, -154.5], [66, -154.7], 23, 34, screenMat('#263238', '#00897b'));
    bill(`${id}-billboard-south`, [48, -96], [74, -96.1], 23, 33, screenMat('#4a148c', '#d81b60'));
    // Welcome sign atop podium, NW.
    const welcome = screenMat('#0b0e13', '#1c2733', 'WELCOME TO TIMES SQUARE');
    bill(`${id}-welcome-sign`, [36.5, -152], [52, -153.5], 37, 42.5, welcome);

    /* ================= entrance / 1500 numerals ================= */
    part('entrance-1500');
    const numerals = canvasMat(160, 640, (g, w, h) => {
      g.fillStyle = '#cfccc2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3c4046';
      g.font = '300 104px Arial, sans-serif';
      g.textAlign = 'center';
      '1500'.split('').forEach((ch, i) => g.fillText(ch, w / 2, 105 + i * 118));
    }) ?? stoneMat;
    box(`${id}-numeral-panel`, 3.4, 15, 0.6, 71.5, 8.6, -93.7, numerals);
    box(`${id}-entrance-canopy`, 12, 0.45, 3.2, 67, 4.6, -92.6, darkMetal);
    for (let i = 0; i < 3; i++) {
      box(`${id}-canopy-post-${i}`, 0.22, 4.6, 0.22, 62.5 + i * 4.5, 2.3, -91.4, darkMetal);
      box(`${id}-entrance-door-${i}`, 1.8, 3.8, 0.25, 64.5 + i * 2.6, 1.9, -93.8, coolGlass);
    }
    box(`${id}-lobby-glow`, 11, 4.2, 0.3, 67, 2.2, -94.15, warmGlass);

    /* ================= tower shaft ================= */
    part('tower-shaft');
    // Slab tower set back from podium edges, diagonal SW cut.
    const towerPts: [number, number][] = [
      [44, -150], [76, -150.5], [76.5, -102], [52, -101.5], [43, -118],
    ];
    prism(`${id}-tower`, towerPts, 21, 110, glassMat);
    // Vertical piers on west + east + north faces.
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      box(`${id}-pier-w${i}`, 0.55, 89, 0.55, 43.6 + t * 0.4, 65.5, -148 + t * 27, darkMetal);
      box(`${id}-pier-e${i}`, 0.55, 89, 0.55, 76.7, 65.5, -148 + t * 44, darkMetal);
    }
    for (let i = 0; i < 8; i++) {
      box(`${id}-pier-n${i}`, 0.55, 89, 0.55, 46 + i * 4.2, 65.5, -150.7, darkMetal);
      box(`${id}-pier-s${i}`, 0.55, 89, 0.55, 54 + i * 3.1, 65.5, -101.2, darkMetal);
    }
    // Floor bands every ~11 m on west face.
    for (let i = 0; i < 8; i++) {
      panel(`${id}-band-w${i}`, [43.8, -149], [43.2, -120], 32 + i * 11, 32.5 + i * 11, darkMetal, 0.32, 0.35);
    }
    // Podium roof terrace slab + railing posts around tower base.
    prism(`${id}-podium-roof`, scaled(0.995), 21.7, 22.05, roofMat);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(`${id}-terrace-post-${i}`, 0.14, 1.1, 0.14,
        cx + Math.cos(a) * 23, 22.6, cz + Math.sin(a) * 29, darkMetal);
    }

    /* ================= tower crown / setback ================= */
    part('tower-crown');
    const crownPts: [number, number][] = [
      [46.5, -148], [74, -148.4], [74.4, -104], [53.5, -103.6], [45.5, -119],
    ];
    prism(`${id}-setback`, crownPts, 110, 120, glassMat);
    prism(`${id}-crown-band`, crownPts.map(([x, z]) => [cx + (x - cx) * 1.015, cz + (z - cz) * 1.015] as [number, number]), 120, 121, darkMetal);
    const topPts: [number, number][] = [
      [49, -146], [71.5, -146.3], [71.8, -106], [55, -105.7], [48.2, -120],
    ];
    prism(`${id}-crown`, topPts, 121, H - 0.8, glassMat);
    prism(`${id}-parapet`, topPts.map(([x, z]) => [cx + (x - cx) * 1.02, cz + (z - cz) * 1.02] as [number, number]), H - 0.8, H, darkMetal);
    // Setback terrace rails.
    for (let i = 0; i < 12; i++) {
      box(`${id}-setback-post-${i}`, 0.14, 1.0, 0.14, 47 + i * 2.4, 110.5, -149.6, darkMetal);
    }

    /* ================= roof plant ================= */
    part('roof-plant');
    box(`${id}-bulkhead`, 12, 3.2, 16, 60, H + 1.6, -128, roofMat);
    box(`${id}-bulkhead-cap`, 12.6, 0.4, 16.6, 60, H + 3.4, -128, darkMetal);
    box(`${id}-hvac-1`, 5, 2.0, 4, 52, H + 1.0, -112, darkMetal);
    box(`${id}-hvac-2`, 4, 1.6, 5, 68, H + 0.8, -140, darkMetal);
    box(`${id}-vent`, 1.6, 2.6, 1.6, 66, H + 1.3, -114, darkMetal);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 12, 8), darkMetal);
    mast.name = `${id}-antenna`;
    mast.position.set(60, H + 9, -128);
    current.add(mast);
    box(`${id}-antenna-cross`, 2.4, 0.16, 0.16, 60, H + 12.5, -128, darkMetal);
  }
}
