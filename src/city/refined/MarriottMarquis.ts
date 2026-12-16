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
 * Near-blank beige concrete east end walls with vertical slit,
 * horizontal window bands on long faces, sail/fin crown blades,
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
 * - atrium interior/elevator cabs suggested, not modelled inside
 * - crown fin profile simplified vs real sail blades
 * - podium billboard is flat panels, real wrap curves at corner
 * - retail/poster-case tenants omitted (unverified currency)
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
    const WING_TOP = 156;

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
      tex.anisotropy = 4;
      return basic
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1, emissive: 0x6a5f4e, emissiveIntensity: 0.72, emissiveMap: tex });
    };

    // Beige concrete panels, horizontal joints (extrude/box UVs in
    // metres on prisms; repeat set so a tile ~ 18 m).
    const concreteMat = ((): THREE.Material => {
      const m = canvasMat(256, 256, (g) => {
        g.fillStyle = '#bfb199'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = `rgba(${120 + (i * 37) % 60},${105 + (i * 53) % 50},${85 + (i * 29) % 40},0.12)`;
          g.fillRect((i * 73) % 256, (i * 131) % 256, 7, 5);
        }
        g.strokeStyle = 'rgba(90,80,66,0.55)'; g.lineWidth = 2;
        for (let y = 0; y <= 256; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
        for (let x = 0; x <= 256; x += 85) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
      }, false);
      const map = (m as THREE.MeshStandardMaterial | null)?.map;
      if (map) map.repeat.set(1.2, 5);
      return m ?? new THREE.MeshStandardMaterial({ color: 0xbfb199, roughness: 0.85, emissive: 0x40382c, emissiveIntensity: 0.55 });
    })();

    // Horizontal hotel window bands (reference close-up): narrow
    // glass strip ~1/3 of floor, tall light-beige spandrel below,
    // dark sill shadow line, one wide unit per room bay (~3.5 m).
    const bandMat = ((): THREE.Material => {
      const m = canvasMat(512, 128, (g) => {
        g.fillStyle = '#c0b198'; g.fillRect(0, 0, 512, 128);
        // spandrel panel joints + tonal variation
        for (let x = 0; x < 8; x++) {
          g.fillStyle = `rgba(${150 + (x * 29) % 40},${135 + (x * 41) % 32},${108 + (x * 17) % 26},0.35)`;
          g.fillRect(x * 64, 62, 64, 66);
        }
        g.strokeStyle = 'rgba(105,92,72,0.65)'; g.lineWidth = 2;
        for (let x = 0; x <= 8; x++) { g.beginPath(); g.moveTo(x * 64, 60); g.lineTo(x * 64, 128); g.stroke(); }
        g.beginPath(); g.moveTo(0, 95); g.lineTo(512, 95); g.stroke();
        // glass strip
        for (let x = 0; x < 4; x++) {
          const shade = (x * 7) % 11;
          g.fillStyle = shade === 0 ? '#7d99a8' : shade === 5 ? '#8a7f86' : (x % 2 ? '#3d5563' : '#2e424e');
          g.fillRect(x * 128 + 6, 16, 116, 40);
          g.fillStyle = 'rgba(200,228,245,0.28)';
          g.fillRect(x * 128 + 6, 16, 116, 13);
          g.fillStyle = 'rgba(20,28,34,0.85)';
          g.fillRect(x * 128 + 62, 16, 4, 40); // centre mullion
        }
        g.fillStyle = '#4a4034'; g.fillRect(0, 56, 512, 6); // sill shadow
        g.fillStyle = '#8d7f68'; g.fillRect(0, 8, 512, 8); // head band
        g.strokeStyle = '#2a2f33'; g.lineWidth = 3;
        for (let x = 0; x <= 4; x++) { g.beginPath(); g.moveTo(x * 128, 12); g.lineTo(x * 128, 58); g.stroke(); }
      }, false);
      const map = (m as THREE.MeshStandardMaterial | null)?.map;
      if (map) map.repeat.set(8, 42);
      return m ?? new THREE.MeshStandardMaterial({ color: 0x9a8c74, roughness: 0.6, emissive: 0x3a342a, emissiveIntensity: 0.6 });
    })();

    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x67696c, roughness: 0.65, metalness: 0.15, emissive: 0x2a2724, emissiveIntensity: 0.8 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2e3236, roughness: 0.5, metalness: 0.55, emissive: 0x14171a, emissiveIntensity: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 0.9, emissive: 0x3d3934, emissiveIntensity: 0.8 });
    const warmGlass = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.2, metalness: 0.2, emissive: 0xffb36b, emissiveIntensity: 0.5, transparent: true, opacity: 0.94 });
    const coolGlass = new THREE.MeshStandardMaterial({ color: 0x2c424e, roughness: 0.15, metalness: 0.4, emissive: 0x16262f, emissiveIntensity: 0.75 });
    const podiumGlass = new THREE.MeshStandardMaterial({ color: 0x54656e, roughness: 0.25, metalness: 0.35, emissive: 0x2e3d45, emissiveIntensity: 0.65 });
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
    panel(`${id}-podium-band-s`, [-140, -253.6], [-45, -253.7], 15, 24.5, podiumGlass, 0.35, 0.3);
    panel(`${id}-podium-band-n`, [-140, -313.1], [-45, -313.1], 15, 24.5, podiumGlass, 0.35, 0.3);
    panel(`${id}-podium-band-w`, [-152.6, -308], [-152.6, -262], 15, 24.5, coolGlass, 0.35, 0.3);
    for (let i = 0; i < 26; i++) {
      box(`${id}-podium-mull-s${i}`, 0.18, 9.5, 0.18, -140 + i * 3.8, 19.75, -252.9, darkMetal);
      box(`${id}-podium-mull-n${i}`, 0.18, 9.5, 0.18, -140 + i * 3.8, 19.75, -313.8, darkMetal);
    }
    // Stone piers south/north.
    for (let i = 0; i < 18; i++) {
      box(`${id}-podium-pier-s${i}`, 0.55, POD, 0.55, -142 + i * 5.6, POD / 2, -253.2, darkMetal);
      box(`${id}-podium-pier-n${i}`, 0.55, POD, 0.55, -142 + i * 5.6, POD / 2, -313.5, darkMetal);
    }

    /* ================= billboard wrap ================= */
    part('billboard-wrap');
    const marriottSign = canvasMat(1536, 256, (g, w, h) => {
      g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 26;
      for (let x = -h; x < w; x += 150) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
      g.fillStyle = '#1c1c1e'; g.textBaseline = 'middle';
      g.font = '300 76px Arial, sans-serif'; g.textAlign = 'right';
      g.fillText('MARRIOTT', w * 0.40, h / 2);
      g.strokeStyle = '#b01e28'; g.lineWidth = 5;
      g.strokeRect(w * 0.425, h * 0.24, w * 0.20, h * 0.52);
      g.textAlign = 'center'; g.font = '300 68px Arial, sans-serif';
      g.fillText('MARQUIS', w * 0.525, h / 2 + 4);
      g.textAlign = 'left'; g.font = '300 76px Arial, sans-serif';
      g.fillText('NEW YORK', w * 0.65, h / 2);
    }) ?? new THREE.MeshBasicMaterial({ color: 0xf2f0ec });
    // East diagonal (Broadway) + south-east return, white band over
    // generic screen, y 7..25.
    panel(`${id}-billboard-east`, [-24.5, -256.5], [-30, -298], 15.5, 24.8, marriottSign, 0.65, 0.7);
    panel(`${id}-billboard-east-screen`, [-24.5, -256.5], [-30, -298], 7, 15.2, screenMat('#123a6e', '#d81b60'), 0.65, 0.7);
    panel(`${id}-billboard-south`, [-44, -253.6], [-24.5, -255.2], 15.5, 24.8, marriottSign, 0.65, 0.7);
    panel(`${id}-billboard-south-screen`, [-44, -253.6], [-24.5, -255.2], 7, 15.2, screenMat('#d81b60', '#7b1fa2'), 0.65, 0.7);
    panel(`${id}-billboard-frame-e`, [-24.5, -256.5], [-30, -298], 24.8, 25.4, darkMetal, 0.65, 0.9);
    panel(`${id}-billboard-frame-s`, [-44, -253.6], [-24.5, -255.2], 24.8, 25.4, darkMetal, 0.65, 0.9);

    /* ================= drum restaurant ================= */
    part('drum-restaurant');
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 7, 36, 1, false), coolGlass);
    drum.name = `${id}-drum-glass`;
    drum.position.set(-38, POD + 4.6, -283);
    current.add(drum);
    const drumRoof = new THREE.Mesh(new THREE.CylinderGeometry(10.7, 10.7, 0.7, 36), roofMat);
    drumRoof.name = `${id}-drum-roof`;
    drumRoof.position.set(-38, POD + 8.45, -283);
    current.add(drumRoof);
    const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.4, 1.1, 36), darkMetal);
    drumBase.name = `${id}-drum-base`;
    drumBase.position.set(-38, POD + 1.6, -283);
    current.add(drumBase);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      box(`${id}-drum-mullion-${i}`, 0.22, 7, 0.22,
        -38 + Math.cos(a) * 10.05, POD + 4.6, -283 + Math.sin(a) * 10.05, darkMetal);
      box(`${id}-terrace-post-${i}`, 0.14, 1.1, 0.14,
        -38 + Math.cos(a) * 13.5, POD + 1.7, -283 + Math.sin(a) * 13.5, darkMetal);
    }
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 0.5, 36), roofMat);
    terrace.name = `${id}-drum-terrace`;
    terrace.position.set(-38, POD + 1.05, -283);
    current.add(terrace);
    // Warm interior glow ring inside drum glass.
    const drumGlow = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 4.5, 24, 1, true), warmGlass);
    drumGlow.name = `${id}-drum-glow`;
    drumGlow.position.set(-38, POD + 4.4, -283);
    current.add(drumGlow);

    /* ================= theatre marquee (45th) ================= */
    part('theatre-marquee');
    const marquisLetters = textMat('#565b60', '#8fb4ff', ['MARQUIS THEATRE']);
    panel(`${id}-marquis-letters`, [-98, -253.6], [-58, -253.65], 13.2, 16.8, marquisLetters, 1.05, 0.4);
    box(`${id}-marquee-canopy`, 34, 0.6, 4.6, -78, 8.6, -251.2, darkMetal);
    const marqueeFace = screenMat('#c9ccd0', '#9aa0a6', 'MARQUIS');
    panel(`${id}-marquee-face`, [-95, -249.1], [-61, -249.1], 9.0, 12.2, marqueeFace, 0.3, 0.5);
    box(`${id}-marquee-soffit`, 34, 0.35, 4.6, -78, 8.25, -251.2, warmGlass);
    for (let i = 0; i < 5; i++) {
      box(`${id}-marquee-post-${i}`, 0.25, 8.6, 0.25, -93 + i * 7.5, 4.3, -249.6, darkMetal);
      box(`${id}-poster-case-${i}`, 2.4, 3.6, 0.3, -92 + i * 7, 2.4, -253.0, screenMat('#263238', '#b01e28'));
      box(`${id}-theatre-door-${i}`, 1.9, 3.8, 0.25, -88.5 + i * 5.2, 1.9, -253.05, coolGlass);
    }

    /* ================= hotel entrance ================= */
    part('hotel-entrance');
    const script = textMat('#f0ece4', '#b01e28', ['Marriott', 'NEW YORK MARQUIS'], true);
    panel(`${id}-entrance-sign`, [-138, -253.6], [-106, -253.65], 6.5, 13, script, 1.05, 0.4);
    box(`${id}-porte-cochere`, 26, 0.55, 6.5, -122, 5.6, -250.2, darkMetal);
    box(`${id}-porte-fascia`, 26, 1.1, 0.4, -122, 5.0, -247.1, redMat);
    for (let i = 0; i < 4; i++) {
      box(`${id}-porte-post-${i}`, 0.35, 5.6, 0.35, -133 + i * 7.3, 2.8, -247.6, darkMetal);
      box(`${id}-entrance-door-${i}`, 2.0, 4.0, 0.25, -130 + i * 5.4, 2.0, -253.05, warmGlass);
    }
    box(`${id}-lobby-glow`, 24, 5.2, 0.3, -122, 2.7, -253.35, warmGlass);
    // North (46th) service/entrance frontage.
    panel(`${id}-north-sign`, [-130, -313.1], [-104, -313.1], 6.5, 11, script, 1.05, 0.4);
    box(`${id}-north-canopy`, 22, 0.5, 4.5, -117, 5.2, -315.6, darkMetal);
    for (let i = 0; i < 4; i++) {
      box(`${id}-north-door-${i}`, 2.0, 4.0, 0.25, -125 + i * 5.4, 2.0, -313.45, warmGlass);
    }

    /* ================= blade signs ================= */
    part('blade-signs');
    const blade = canvasMat(192, 1024, (g, w, h) => {
      g.fillStyle = '#c01622'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
      g.font = 'bold 92px Arial, sans-serif'; g.textBaseline = 'middle';
      g.fillText('MARRIOTT MARQUIS', 0, -38);
      g.font = 'bold 72px Arial, sans-serif';
      g.fillText('NEW YORK', 0, 52);
      g.restore();
      g.beginPath(); g.arc(w / 2, h - 90, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c01622'; g.font = 'bold 96px Arial, sans-serif';
      g.textBaseline = 'middle'; g.fillText('P', w / 2, h - 84);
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
      // Solid corner piers along long faces.
      for (const z of [z0 - 0.25, z1 + 0.25]) {
        box(`${id}-${tag}-pier-e-${z}`, 2.2, WING_TOP - POD, 0.9, x1 - 1.2, (POD + WING_TOP) / 2, z, concreteMat);
        box(`${id}-${tag}-pier-w-${z}`, 2.2, WING_TOP - POD, 0.9, x0 + 1.2, (POD + WING_TOP) / 2, z, concreteMat);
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
    box(`${id}-elevator-core`, 12, WING_TOP - POD - 6, 15,
      -64, (POD + WING_TOP - 6) / 2, -283.5, coolGlass);
    for (let i = 0; i < 6; i++) {
      box(`${id}-core-mullion-${i}`, 0.35, WING_TOP - POD - 6, 0.35,
        -57.8, (POD + WING_TOP - 6) / 2, -290 + i * 2.7, darkMetal);
    }
    // Balcony stacks protruding east between wings (reference):
    // lower curved-front stack above drum, upper stack, recess
    // between. Band-textured fronts, slab edges each ~3 floors.
    const stack = (tag: string, y0: number, y1: number): void => {
      box(`${id}-atrium-stack-${tag}`, 14, y1 - y0, 19,
        -51, (y0 + y1) / 2, -283.5, bandMat);
      const curve = new THREE.Mesh(
        new THREE.CylinderGeometry(9.5, 9.5, y1 - y0, 20, 1, false, -Math.PI / 2, Math.PI),
        concreteMat,
      );
      curve.name = `${id}-atrium-stack-${tag}-curve`;
      curve.position.set(-44, (y0 + y1) / 2, -283.5);
      curve.rotation.y = Math.PI / 2;
      current.add(curve);
      for (let y = y0 + 3.1; y < y1; y += 3.1) {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(9.62, 9.62, 0.55, 20, 1, true, -Math.PI / 2, Math.PI),
          coolGlass,
        );
        ring.name = `${id}-atrium-stack-${tag}-ring-${Math.round(y)}`;
        ring.position.set(-44, y, -283.5);
        ring.rotation.y = Math.PI / 2;
        current.add(ring);
      }
      for (let y = y0 + 9; y < y1; y += 9.3) {
        box(`${id}-atrium-stack-${tag}-slab-${Math.round(y)}`, 15.5, 0.7, 20,
          -50.5, y, -283.5, concreteMat);
      }
      box(`${id}-atrium-stack-${tag}-cap`, 15.5, 0.9, 20,
        -50.5, y1 + 0.45, -283.5, concreteMat);
    };
    stack('lower', POD + 8, POD + 34);
    stack('upper', POD + 52, POD + 74);
    // West atrium end wall (blank) + slit.
    box(`${id}-atrium-west-wall`, 1.2, WING_TOP - POD, 22, -147, (POD + WING_TOP) / 2, -283.5, concreteMat);
    box(`${id}-atrium-west-slit`, 0.35, WING_TOP - POD - 24, 1.1, -147.7, (POD + WING_TOP) / 2, -283.5, coolGlass);

    /* ================= crown fins / The View ================= */
    part('crown-fins');
    // Dark glass View band inset at centre-west (reference), not
    // across the full wings; wing parapets stay plain concrete.
    box(`${id}-view-band`, 50, 6, 34, -110, WING_TOP + 4.2, -283.5, coolGlass);
    for (let i = 0; i < 12; i++) {
      box(`${id}-view-mullion-${i}`, 0.3, 6, 0.3, -133 + i * 4.2, WING_TOP + 4.2, -266.2, darkMetal);
      box(`${id}-view-mullion-n${i}`, 0.3, 6, 0.3, -133 + i * 4.2, WING_TOP + 4.2, -300.8, darkMetal);
    }
    box(`${id}-view-roof`, 46, 1.0, 32, -110, WING_TOP + 7.7, -283.5, roofMat);
    // Sail fins: curved triangular blades rising to recorded roof.
    const fin = (name: string, x: number, z: number, len: number, top: number): void => {
      const shape = new THREE.Shape();
      shape.moveTo(-len / 2, 0);
      shape.lineTo(len / 2, 0);
      shape.quadraticCurveTo(len * 0.30, top * 0.55, len * 0.05, top);
      shape.quadraticCurveTo(-len * 0.18, top * 0.45, -len / 2, 0);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.3, bevelEnabled: false });
      const mesh = new THREE.Mesh(geo, concreteMat);
      mesh.name = name;
      mesh.rotation.y = Math.PI / 2; // sail profile faces east
      mesh.position.set(x - 0.65, WING_TOP + 7.7, z);
      current.add(mesh);
    };
    fin(`${id}-fin-main`, -98, -283.5, 20, H - WING_TOP - 7.7);
    fin(`${id}-fin-south`, -114, -263.25, 14, H - WING_TOP - 9.5);
    fin(`${id}-fin-north`, -114, -303.25, 14, H - WING_TOP - 9.5);

    /* ================= roof plant ================= */
    part('roof-plant');
    box(`${id}-bulkhead-s`, 18, 3.0, 10, -128, WING_TOP + 2.6, -263, roofMat);
    box(`${id}-bulkhead-n`, 18, 3.0, 10, -128, WING_TOP + 2.6, -303, roofMat);
    box(`${id}-hvac-1`, 6, 2.0, 5, -62, WING_TOP + 2.1, -262, darkMetal);
    box(`${id}-hvac-2`, 6, 2.0, 5, -62, WING_TOP + 2.1, -304, darkMetal);
    box(`${id}-vent`, 2, 2.6, 2, -140, WING_TOP + 2.4, -283, darkMetal);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 13, 8), darkMetal);
    mast.name = `${id}-antenna`;
    mast.position.set(-128, WING_TOP + 10, -283);
    current.add(mast);
  }
}
