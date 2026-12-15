import * as THREE from 'three';
import { SceneComponent } from '../../core/SceneComponent.ts';
import type { BuildingRecord } from '../../buildings/types.ts';

/**
 * One Times Square (1475 Broadway), refined per
 * docs/building-refinement.md — replaces the single extrusion.
 *
 * Researched form (accessed 2026-12-15): 25-storey trapezoidal
 * tower, 111 m roof / 127 m antenna (NYC record: 102.72 m roof —
 * modelled to the record, mast above). 2022-2026 Jamestown
 * redevelopment: glass curtain wall on south/west/east, advertising
 * screens retained on the north-facing sign surfaces, 19th-storey
 * wraparound Skywalk deck cantilevering north with glass windscreen
 * and glass elevators, LED ribbon, entry canopy, zipper ticker at
 * the base, New Year's Eve ball (12 ft) on its mast.
 * Sources: Wikipedia/AIA NY/ENR summaries of the redevelopment.
 */
export class OneTimesSquare extends SceneComponent {
  readonly record: BuildingRecord;

  constructor(record: BuildingRecord, _options: { edges?: boolean } = {}) {
    super(record.id);
    this.record = record;
    const H = record.heightM;
    const outer = record.footprint[0]!.outer;
    const cx = 22;
    const cz = -38;

    const canvasTexture = (
      draw: (g: CanvasRenderingContext2D) => void,
    ): THREE.Material | null => {
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      draw(c.getContext('2d')!);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return new THREE.MeshBasicMaterial({ map: tex });
    };

    // Glass curtain wall: dark blue-grey with mullion grid.
    const glass = canvasTexture((g) => {
      g.fillStyle = '#2c3e4a'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#3d5568';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++)
        if ((x * 7 + y * 13) % 5 !== 0) g.fillRect(x * 64 + 3, y * 32 + 3, 58, 26);
      g.strokeStyle = '#141c22'; g.lineWidth = 3;
      for (let x = 0; x <= 4; x++) { g.beginPath(); g.moveTo(x * 64, 0); g.lineTo(x * 64, 256); g.stroke(); }
      for (let y = 0; y <= 8; y++) { g.beginPath(); g.moveTo(0, y * 32); g.lineTo(256, y * 32); g.stroke(); }
    }) ?? new THREE.MeshLambertMaterial({ color: 0x2c3e4a });
    const darkMetal = new THREE.MeshLambertMaterial({ color: 0x23282c });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x3a3f42 });

    // Tier prism from footprint scaled about the centroid.
    const tier = (
      name: string, scale: number, y0: number, y1: number,
      material: THREE.Material,
    ): void => {
      const shape = new THREE.Shape(
        outer.map(([x, z]) => new THREE.Vector2(
          cx + (x - cx) * scale, -(cz + (z - cz) * scale),
        )),
      );
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: y1 - y0, bevelEnabled: false,
      });
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.position.y = y0;
      this.group.add(mesh);
    };

    tier('bin-1022581-base', 1.0, 0, 12, glass);
    tier('bin-1022581-shaft', 0.97, 12, H - 14, glass);
    tier('bin-1022581-crown', 0.88, H - 14, H - 4, glass);
    tier('bin-1022581-roof', 0.8, H - 4, H, roofMat);

    // Sign panels fitted to footprint edges (outward-normal offset).
    const panel = (
      name: string, from: [number, number], to: [number, number],
      y0: number, y1: number, color: number, offset = 0.45,
    ): void => {
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      let nx = dz / length;
      let nz = -dx / length;
      const mx = (from[0] + to[0]) / 2;
      const mz = (from[1] + to[1]) / 2;
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const screen = canvasTexture((g) => {
        const hex = `#${color.toString(16).padStart(6, '0')}`;
        const grad = g.createLinearGradient(0, 0, 256, 256);
        grad.addColorStop(0, hex); grad.addColorStop(1, '#0d1116');
        g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
        g.fillStyle = 'rgba(255,255,255,0.16)';
        g.beginPath(); g.arc(70, 80, 55, 0, Math.PI * 2); g.fill();
        g.fillRect(120, 150, 110, 16); g.fillRect(120, 180, 80, 16);
        g.strokeStyle = '#05070a'; g.lineWidth = 16; g.strokeRect(0, 0, 256, 256);
      }) ?? new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.3 });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(length * 0.96, y1 - y0, 0.6), screen,
      );
      mesh.name = name;
      mesh.position.set(mx + nx * offset, (y0 + y1) / 2, mz + nz * offset);
      mesh.rotation.y = Math.atan2(-dz, dx);
      this.group.add(mesh);
    };

    const west: [[number, number], [number, number]] = [[14.24, -32.27], [15.3, -57.26]];
    const diagonal: [[number, number], [number, number]] = [[33.15, -14.48], [21.98, -57.2]];
    const north: [[number, number], [number, number]] = [[15.3, -57.26], [21.98, -57.2]];
    const screens: [number, number, number][] = [
      [14, 34, 0x1d4e89], [35, 55, 0x8c2f39], [56, 76, 0x14665a], [77, 94, 0xb07d2b],
    ];
    screens.forEach(([y0, y1, color], i) => {
      panel(`bin-1022581-sign-west-${i + 1}`, west[0], west[1], y0, y1, color);
      panel(`bin-1022581-sign-broadway-${i + 1}`, diagonal[0], diagonal[1], y0, y1, color);
    });
    panel('bin-1022581-sign-north', north[0], north[1], 20, 94, 0x27348c);

    // Zipper ticker band + entry canopy at the base (south).
    panel('bin-1022581-zipper', [14.07, -14.67], [33.15, -14.48], 4.2, 6.2, 0xc8c2b4, 0.55);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 3.4), darkMetal);
    canopy.name = 'bin-1022581-canopy';
    canopy.position.set(23.6, 4, -12.8);
    this.group.add(canopy);

    // Skywalk deck at the 19th storey: wraparound slab cantilevering
    // north, glass windscreen, glass elevator shafts.
    const deckY = H * 0.76;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(17, 0.7, 24), darkMetal);
    deck.name = 'bin-1022581-deck';
    deck.position.set(20, deckY, -55);
    this.group.add(deck);
    const windscreenMat = new THREE.MeshLambertMaterial({
      color: 0x9fc4d4, transparent: true, opacity: 0.35,
    });
    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(20, 2.4, 0.15), windscreenMat);
    windscreen.name = 'bin-1022581-deck-windscreen';
    windscreen.position.set(20, deckY + 1.5, -66.9);
    this.group.add(windscreen);
    for (const [i, x] of [16, 24].entries()) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.6, deckY, 2.6), windscreenMat);
      shaft.name = `bin-1022581-elevator-${i + 1}`;
      shaft.position.set(x, deckY / 2, -59);
      this.group.add(shaft);
    }

    // LED ribbon up the south-west corner.
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, H - 8, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    );
    ribbon.name = 'bin-1022581-ribbon';
    ribbon.position.set(13.9, (H - 8) / 2 + 4, -15);
    this.group.add(ribbon);

    // Ball mast + 12 ft ball.
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.32, 20, 8), darkMetal,
    );
    mast.name = 'bin-1022581-mast';
    mast.position.set(cx, H + 10, cz);
    this.group.add(mast);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(1.83, 28, 20),
      new THREE.MeshLambertMaterial({
        color: 0xe8e2d2, emissive: 0x9a927c, emissiveIntensity: 0.45,
      }),
    );
    ball.name = 'bin-1022581-ball';
    ball.position.set(cx, H + 16, cz);
    this.group.add(ball);

    // ---- 20x detail pass: real geometry, instanced where repeated ----
    const instanced = (
      name: string, geometry: THREE.BufferGeometry,
      material: THREE.Material, matrices: THREE.Matrix4[],
    ): void => {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      mesh.name = name;
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      this.group.add(mesh);
    };
    const m4 = (
      x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1,
    ): THREE.Matrix4 => new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
      new THREE.Vector3(sx, sy, sz),
    );
    const edgePoint = (
      from: [number, number], to: [number, number], t: number, offset: number,
    ): [number, number, number] => {
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      let nx = dz / length;
      let nz = -dx / length;
      const x = from[0] + dx * t;
      const z = from[1] + dz * t;
      if ((x - cx) * nx + (z - cz) * nz < 0) { nx = -nx; nz = -nz; }
      return [x + nx * offset, z + nz * offset, Math.atan2(-dz, dx)];
    };

    // Window units with frames on glass faces (south + east return),
    // floor by floor, bay by bay.
    const southEdge: [[number, number], [number, number]] = [[14.07, -14.67], [33.15, -14.48]];
    const windowMats: THREE.Matrix4[] = [];
    const frameMats: THREE.Matrix4[] = [];
    for (let floor = 0; floor < 22; floor++) {
      const y = 14 + floor * 3.9;
      if (y > H - 16) break;
      for (let bay = 0; bay < 9; bay++) {
        const [x, z, ry] = edgePoint(southEdge[0], southEdge[1], (bay + 0.5) / 9, 0.62);
        windowMats.push(m4(x, y, z, ry));
        frameMats.push(m4(x, y, z, ry));
      }
    }
    instanced('bin-1022581-window-frames', new THREE.BoxGeometry(1.7, 2.6, 0.18),
      darkMetal, frameMats);
    instanced('bin-1022581-windows', new THREE.BoxGeometry(1.45, 2.35, 0.22),
      new THREE.MeshLambertMaterial({ color: 0x8fb6c9, emissive: 0x2c4656, emissiveIntensity: 0.5 }),
      windowMats);

    // Floor bands / cornices wrapping the shaft every storey.
    const bandMats: THREE.Matrix4[] = [];
    for (let floor = 0; floor < 25; floor++) {
      const y = 3 + floor * 4.1;
      if (y > H - 3) break;
      bandMats.push(m4(cx, y, cz, 0, 1, 1, 1));
    }
    // (bands rendered as thin tier rings below via tier())
    for (let floor = 0; floor < 25; floor++) {
      const y = 3 + floor * 4.1;
      if (y > H - 3) break;
      tier(`bin-1022581-band-${floor + 1}`, 0.985, y, y + 0.28, darkMetal);
    }

    // Sign support trusses behind each screen tier.
    const trussMats: THREE.Matrix4[] = [];
    for (const [from, to] of [west, diagonal]) {
      for (let i = 0; i <= 10; i++) {
        for (const y of [24, 45, 66, 85]) {
          const [x, z, ry] = edgePoint(from, to, i / 10, 0.15);
          trussMats.push(m4(x, y, z, ry));
        }
      }
    }
    instanced('bin-1022581-sign-trusses', new THREE.BoxGeometry(0.22, 18, 0.22),
      darkMetal, trussMats);

    // Deck railing posts + rails, elevator mullions.
    const postMats: THREE.Matrix4[] = [];
    for (let i = 0; i <= 16; i++) postMats.push(m4(11.8 + i * 1.02, deckY + 1.2, -66.9));
    for (let i = 0; i <= 20; i++) {
      postMats.push(m4(11.8, deckY + 1.2, -66.9 + i * 1.15));
      postMats.push(m4(28.2, deckY + 1.2, -66.9 + i * 1.15));
    }
    instanced('bin-1022581-deck-posts', new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6),
      darkMetal, postMats);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 0.12), darkMetal);
    rail.name = 'bin-1022581-deck-rail';
    rail.position.set(20, deckY + 2.45, -66.9);
    this.group.add(rail);

    // Storefront doors + mullions at the base, south face.
    const doorMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 7; i++) {
      const [x, z, ry] = edgePoint(southEdge[0], southEdge[1], (i + 0.5) / 7, 0.6);
      doorMats.push(m4(x, 1.8, z, ry));
    }
    instanced('bin-1022581-doors', new THREE.BoxGeometry(1.6, 3.4, 0.2),
      new THREE.MeshLambertMaterial({ color: 0x6f96a8, emissive: 0x223842, emissiveIntensity: 0.6 }),
      doorMats);

    // Corner piers, roof equipment, mast lattice.
    const pierMats = outer.map(([x, z]) => m4(x, H / 2, z, 0, 1, H, 1));
    instanced('bin-1022581-piers', new THREE.BoxGeometry(0.7, 1, 0.7), darkMetal, pierMats);
    const roofUnits: [number, number, number, number][] = [
      [18, -30, 4, 3], [26, -42, 5, 4], [20, -48, 3, 2.4], [27, -26, 3, 2],
    ];
    roofUnits.forEach(([x, z, w, h], i) => {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), roofMat);
      unit.name = `bin-1022581-roof-unit-${i + 1}`;
      unit.position.set(x, H + h / 2, z);
      this.group.add(unit);
    });
    const latticeMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 12; i++) {
      const y = H + 1 + i * 1.6;
      latticeMats.push(m4(cx - 0.8, y, cz), m4(cx + 0.8, y, cz),
        m4(cx, y, cz - 0.8), m4(cx, y, cz + 0.8));
    }
    instanced('bin-1022581-mast-lattice', new THREE.BoxGeometry(0.12, 1.7, 0.12),
      darkMetal, latticeMats);

    // ---- Second 20x pass: 1:1 detail density ----
    const edges: [string, [number, number], [number, number]][] = [
      ['south', southEdge[0], southEdge[1]],
      ['west', west[0], west[1]],
      ['broadway', diagonal[0], diagonal[1]],
      ['north', north[0], north[1]],
    ];
    // Mullions: vertical fins every bay on every face, full height.
    const finMats: THREE.Matrix4[] = [];
    const spandrelMats: THREE.Matrix4[] = [];
    for (const [, from, to] of edges) {
      const length = Math.hypot(to[0]-from[0], to[1]-from[1]);
      const bays = Math.max(3, Math.round(length / 1.8));
      for (let i = 0; i <= bays; i++) {
        const [x, z, ry] = edgePoint(from, to, i / bays, 0.55);
        finMats.push(m4(x, H / 2, z, ry, 1, H, 1));
      }
      for (let floor = 0; floor < 25; floor++) {
        const y = 2 + floor * 4.1;
        if (y > H - 2) break;
        const [x, z, ry] = edgePoint(from, to, 0.5, 0.55);
        spandrelMats.push(m4(x, y, z, ry, length, 1, 1));
      }
    }
    instanced('bin-1022581-mullions', new THREE.BoxGeometry(0.16, 1, 0.3), darkMetal, finMats);
    instanced('bin-1022581-spandrels', new THREE.BoxGeometry(1, 0.5, 0.3), darkMetal, spandrelMats);

    // LED module grid on sign faces: small emissive tiles.
    const ledMats: THREE.Matrix4[] = [];
    for (const [, from, to] of edges.slice(1)) {
      const length = Math.hypot(to[0]-from[0], to[1]-from[1]);
      const cols = Math.round(length / 1.1);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < 36; r++) {
          if ((c * 31 + r * 17) % 7 === 0) continue;
          const [x, z, ry] = edgePoint(from, to, (c + 0.5) / cols, 0.85);
          ledMats.push(m4(x, 16 + r * 2.15, z, ry));
        }
      }
    }
    instanced('bin-1022581-led-modules', new THREE.BoxGeometry(0.85, 1.7, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xdfe8ee }), ledMats);

    // Ball crystal facets.
    const facetMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 240; i++) {
      const phi = Math.acos(1 - 2 * (i + 0.5) / 240);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      facetMats.push(m4(
        cx + 1.86 * Math.sin(phi) * Math.cos(theta),
        H + 16 + 1.86 * Math.cos(phi),
        cz + 1.86 * Math.sin(phi) * Math.sin(theta),
      ));
    }
    instanced('bin-1022581-ball-facets', new THREE.OctahedronGeometry(0.22),
      new THREE.MeshLambertMaterial({ color: 0xf2ead2, emissive: 0xa79b78, emissiveIntensity: 0.7 }),
      facetMats);

    // Deck glass panels + elevator frame grid.
    const glassPanelMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 14; i++) glassPanelMats.push(m4(12.4 + i * 1.18, deckY + 1.25, -66.85));
    instanced('bin-1022581-deck-glass', new THREE.BoxGeometry(1.1, 2.3, 0.06),
      windscreenMat, glassPanelMats);
    const elevatorFrameMats: THREE.Matrix4[] = [];
    for (const x of [16, 24]) {
      for (let i = 0; i < 20; i++) elevatorFrameMats.push(m4(x, 2 + i * (deckY / 20), -57.6));
    }
    instanced('bin-1022581-elevator-frames', new THREE.BoxGeometry(2.7, 0.18, 0.18),
      darkMetal, elevatorFrameMats);

    // Lobby glow, canopy supports, parapet railing, roof vents.
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(15, 3.6, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xffe2ae }));
    lobby.name = 'bin-1022581-lobby';
    lobby.position.set(23.6, 2, -13.9);
    this.group.add(lobby);
    const supportMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 6; i++) supportMats.push(m4(17.6 + i * 2.4, 2, -11.4));
    instanced('bin-1022581-canopy-supports', new THREE.CylinderGeometry(0.09, 0.09, 4, 8),
      darkMetal, supportMats);
    const parapetMats: THREE.Matrix4[] = [];
    for (const [, from, to] of edges) {
      const length = Math.hypot(to[0]-from[0], to[1]-from[1]);
      const n = Math.round(length / 1.4);
      for (let i = 0; i <= n; i++) {
        const [x, z, ry] = edgePoint(from, to, i / n, -0.4);
        parapetMats.push(m4(x, H + 0.6, z, ry));
      }
    }
    instanced('bin-1022581-parapet-posts', new THREE.BoxGeometry(0.1, 1.2, 0.1),
      darkMetal, parapetMats);
    const ventMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 10; i++) ventMats.push(m4(17 + (i % 5) * 2.6, H + 0.8, -28 - Math.floor(i / 5) * 12));
    instanced('bin-1022581-roof-vents', new THREE.CylinderGeometry(0.45, 0.55, 1.6, 10),
      roofMat, ventMats);

    // ---- Reference-driven corrections (docs/reference/one-times-square) ----
    // Hero screen: ONE huge vertical LED on south face centre-right.
    const hero = new THREE.Mesh(new THREE.BoxGeometry(11, 62, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x14181d }));
    hero.name = 'bin-1022581-hero-screen';
    hero.position.set(27.5, 52, -13.7);
    this.group.add(hero);
    const heroFace = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 61),
      new THREE.MeshBasicMaterial({ color: 0x2e4a5e }));
    heroFace.name = 'bin-1022581-hero-face';
    heroFace.position.set(27.5, 52, -13.42);
    this.group.add(heroFace);
    // Projecting glass elevator shaft, south-west, full height.
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.2, H - 6, 3.2), windscreenMat);
    shaft.name = 'bin-1022581-elevator-shaft-sw';
    shaft.position.set(17.5, (H - 6) / 2, -13.2);
    this.group.add(shaft);
    const shaftFrameMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 26; i++) shaftFrameMats.push(m4(17.5, 2 + i * 3.8, -11.55));
    instanced('bin-1022581-shaft-frames', new THREE.BoxGeometry(3.3, 0.22, 0.22),
      darkMetal, shaftFrameMats);
    // Green zipper ticker wrapping at low level + red name sign low-left.
    const ticker = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.1, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x39d353 }));
    ticker.name = 'bin-1022581-ticker-green';
    ticker.position.set(23.6, 10.5, -13.8);
    this.group.add(ticker);
    const redSign = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.5, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xd92323 }));
    redSign.name = 'bin-1022581-name-sign-red';
    redSign.position.set(18.5, 16, -13.8);
    this.group.add(redSign);
    // Skywalk central glass-floor cutout: frame + inner railing.
    const cutFrame = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 14), darkMetal);
    cutFrame.name = 'bin-1022581-deck-cutout-frame';
    cutFrame.position.set(20, deckY + 0.35, -55);
    this.group.add(cutFrame);
    const cutGlass = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 13.4), windscreenMat);
    cutGlass.name = 'bin-1022581-deck-cutout-glass';
    cutGlass.position.set(20, deckY + 0.42, -55);
    this.group.add(cutGlass);
    const innerPostMats: THREE.Matrix4[] = [];
    for (let i = 0; i <= 8; i++) {
      innerPostMats.push(m4(15.7 + i * 1.08, deckY + 1.2, -61.8));
      innerPostMats.push(m4(15.7 + i * 1.08, deckY + 1.2, -48.2));
    }
    for (let i = 0; i <= 12; i++) {
      innerPostMats.push(m4(15.7, deckY + 1.2, -61.8 + i * 1.13));
      innerPostMats.push(m4(24.3, deckY + 1.2, -61.8 + i * 1.13));
    }
    instanced('bin-1022581-deck-inner-posts', new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6),
      darkMetal, innerPostMats);
    // Dark fascia band under deck + underside sign panel.
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.6, 24.4), darkMetal);
    fascia.name = 'bin-1022581-deck-fascia';
    fascia.position.set(20, deckY - 0.9, -55);
    this.group.add(fascia);
    const underSign = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x101418 }));
    underSign.name = 'bin-1022581-deck-underside-sign';
    underSign.position.set(20, deckY - 2.2, -66.5);
    this.group.add(underSign);

    // ---- Round 2 reference corrections ----
    // Stepped pyramid crown tiers.
    tier('bin-1022581-crown-step-1', 0.72, H, H + 4, windscreenMat);
    tier('bin-1022581-crown-step-2', 0.55, H + 4, H + 7.5, windscreenMat);
    tier('bin-1022581-crown-step-3', 0.38, H + 7.5, H + 10.5, windscreenMat);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 4, 8), darkMetal);
    finial.name = 'bin-1022581-finial';
    finial.position.set(cx, H + 12.5, cz);
    this.group.add(finial);
    // Overhanging terrace ring below crown.
    tier('bin-1022581-terrace-ring', 1.04, H - 9, H - 7.6, darkMetal);
    // West hero screen (tall black panel).
    const [wx, wz, wry] = edgePoint(west[0], west[1], 0.5, 0.9);
    const westScreen = new THREE.Mesh(new THREE.BoxGeometry(16, 44, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x0d0f12 }));
    westScreen.name = 'bin-1022581-west-screen';
    westScreen.position.set(wx, 38, wz);
    westScreen.rotation.y = wry;
    this.group.add(westScreen);
    // Orange corner ticker + purple entrance ribbon.
    const orangeTicker = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf26a1b }));
    orangeTicker.name = 'bin-1022581-ticker-orange';
    orangeTicker.position.set(23.6, 8.6, -13.75);
    this.group.add(orangeTicker);
    const purpleRibbon = new THREE.Mesh(new THREE.BoxGeometry(19, 0.8, 1.6),
      new THREE.MeshBasicMaterial({ color: 0x7a4fd0 }));
    purpleRibbon.name = 'bin-1022581-entrance-ribbon';
    purpleRibbon.position.set(23.6, 5.2, -13.2);
    this.group.add(purpleRibbon);
    // Grated roof platform + diagonal ball braces.
    const platform = new THREE.Mesh(new THREE.BoxGeometry(13, 0.35, 16),
      new THREE.MeshLambertMaterial({ color: 0x565d63 }));
    platform.name = 'bin-1022581-roof-platform';
    platform.position.set(cx, H + 0.4, cz);
    this.group.add(platform);
    const braceMats: THREE.Matrix4[] = [];
    for (const [dx, dz] of [[-6, -7], [6, -7], [-6, 7], [6, 7]] as const) {
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 15, 8), darkMetal);
      brace.name = `bin-1022581-ball-brace-${dx}-${dz}`;
      brace.position.set(cx + dx / 2, H + 7, cz + dz / 2);
      brace.lookAt(cx, H + 14, cz);
      brace.rotateX(Math.PI / 2);
      this.group.add(brace);
    }
    // Darken ball facets toward crystal red/white geodesic read.
    const ballGlow = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xc23b3b }));
    ballGlow.name = 'bin-1022581-ball-core';
    ballGlow.position.set(cx, H + 16, cz);
    this.group.add(ballGlow);

    // ---- Guidance from Sampson's stylized example ----
    // Canvas screen art with composed graphics + real signage text.
    const screenArt = (name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
      if (typeof document === 'undefined') return new THREE.MeshBasicMaterial({ color: 0x18222c });
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = Math.round(512 * h / w);
      const ctx = canvas.getContext('2d')!;
      draw(ctx);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex });
    };
    const heroArt = screenArt('hero', 11, 62, (c) => {
      const g = c.createLinearGradient(0, 0, 0, c.canvas.height);
      g.addColorStop(0, '#101820'); g.addColorStop(1, '#1d3a4d');
      c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.fillStyle = '#ffffff'; c.font = 'bold 54px system-ui';
      c.fillText('one', 36, 90); c.fillText('times', 36, 150); c.fillText('square', 36, 210);
      c.fillStyle = '#d92323'; c.beginPath();
      c.arc(256, c.canvas.height * 0.55, 120, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.font = 'bold 44px system-ui';
      c.fillText('RESERVE', 36, c.canvas.height - 160);
      c.fillText('NOW', 36, c.canvas.height - 105);
    });
    const heroArtMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 61), heroArt);
    heroArtMesh.name = 'bin-1022581-hero-art';
    heroArtMesh.position.set(27.5, 52, -13.38);
    this.group.add(heroArtMesh);
    // North terrace slab (17th floor) + deck space truss.
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 22),
      new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.8 }));
    terrace.name = 'bin-1022581-north-terrace';
    terrace.position.set(20, 66.5, -52);
    this.group.add(terrace);
    const trussStruts: THREE.Matrix4[] = [];
    for (let i = 0; i <= 8; i++) {
      trussStruts.push(m4(12.5 + i * 1.9, deckY - 3.4, -66));
      trussStruts.push(m4(12.5 + i * 1.9, deckY - 3.4, -44));
    }
    instanced('bin-1022581-deck-truss', new THREE.BoxGeometry(0.28, 5.5, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.45, metalness: 0.45 }),
      trussStruts);
    // Year numerals under ball.
    const numerals = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xffe3a0 }));
    numerals.name = 'bin-1022581-year-numerals';
    numerals.position.set(cx, H + 3.2, cz + 6.5);
    this.group.add(numerals);
    // Correct ticker heights: blue 4ft base ticker, green 3ft marquee.
    const blueTicker = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.2, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x1b3fae }));
    blueTicker.name = 'bin-1022581-ticker-blue';
    blueTicker.position.set(23.6, 5.9, -13.8);
    this.group.add(blueTicker);
  }
}
