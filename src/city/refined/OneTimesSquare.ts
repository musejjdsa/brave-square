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
    // Dark facade glass for crown (canvas glass reads pale/unlit there).
    const darkGlass = new THREE.MeshStandardMaterial({
      color: 0x33495a, roughness: 0.22, metalness: 0.3,
      emissive: 0x16242f, emissiveIntensity: 0.85,
    });


    /* ---------- distinct part groups ----------
     * Each distinct piece is its own named group so it can be
     * positioned, handled, refined, and rendered alone
     * (?building=<id>&group=<part>): base-entrance, tower-shaft,
     * hero-screen, west-screen, sign-tiers, zipper-tickers,
     * elevator-shafts, skywalk-deck, north-terrace, crown,
     * ball-spire, roof-plant. */
    const parts = new Map<string, THREE.Group>();
    let current: THREE.Group = this.group;
    const part = (name: string): THREE.Group => {
      let g = parts.get(name);
      if (!g) {
        g = new THREE.Group();
        g.name = `${record.id}-${name}`;
        parts.set(name, g);
        this.group.add(g);
      }
      current = g;
      return g;
    };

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
      current.add(mesh);
    };

    part('base-entrance');
    tier('bin-1022581-base', 1.0, 0, 12, glass);
    part('tower-shaft');
    tier('bin-1022581-shaft', 0.97, 12, H - 14, glass);
    part('crown');
    tier('bin-1022581-crown', 0.88, H - 14, H - 4, darkGlass);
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
      current.add(mesh);
    };

    const west: [[number, number], [number, number]] = [[14.24, -32.27], [15.3, -57.26]];
    const diagonal: [[number, number], [number, number]] = [[33.15, -14.48], [21.98, -57.2]];
    const north: [[number, number], [number, number]] = [[15.3, -57.26], [21.98, -57.2]];
    const screens: [number, number, number][] = [
      [14, 34, 0x1d4e89], [35, 55, 0x8c2f39], [56, 76, 0x14665a], [77, 94, 0xb07d2b],
    ];
    part('sign-tiers');
    screens.forEach(([y0, y1, color], i) => {
      panel(`bin-1022581-sign-west-${i + 1}`, west[0], west[1], y0, y1, color);
      panel(`bin-1022581-sign-broadway-${i + 1}`, diagonal[0], diagonal[1], y0, y1, color);
    });
    panel('bin-1022581-sign-north', north[0], north[1], 20, 94, 0x27348c);

    // Zipper ticker band + entry canopy at the base (south).
    part('base-entrance');
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 3.4), darkMetal);
    canopy.name = 'bin-1022581-canopy';
    canopy.position.set(23.6, 4, -12.8);
    current.add(canopy);

    // Skywalk deck at the 19th storey: wraparound slab cantilevering
    // north, glass windscreen, glass elevator shafts.
    const deckY = H * 0.76;
    // Deck slab in segments around the central glass-floor opening
    // (hole x 15.7-24.3, z -61.8..-48.2): no deck top under cutout.
    const deckSegs: [string, number, number, number, number][] = [
      ['west', 4.2, 24, 13.6, -55], ['east', 4.2, 24, 26.4, -55],
      ['north', 8.6, 5.2, 20, -64.4], ['south', 8.6, 5.2, 20, -45.6],
    ];
    part('skywalk-deck');
    for (const [seg, w, d, x, z] of deckSegs) {
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.7, d), darkMetal);
      segMesh.name = `bin-1022581-deck-${seg}`;
      segMesh.position.set(x, deckY, z);
      current.add(segMesh);
    }
    const windscreenMat = new THREE.MeshLambertMaterial({
      color: 0x9fc4d4, transparent: true, opacity: 0.35,
    });
    // Full-perimeter glass windscreen (reference: panels all round,
    // ~2.4 m tall, slim posts at joints, continuous top rail).
    const deckEdge = { x0: 11.6, x1: 28.4, z0: -66.9, z1: -43.1 };
    const windPostMats: THREE.Matrix4[] = [];
    const windPanel = (name: string, w: number, x: number, z: number, ry: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, 0.08), windscreenMat);
      m.name = name; m.position.set(x, deckY + 1.68, z); m.rotation.y = ry;
      current.add(m);
    };
    // posts/panels need m4/instanced defined later; collect coords here
    const windPosts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const x = deckEdge.x0 + (i / 12) * (deckEdge.x1 - deckEdge.x0);
      windPosts.push([x, deckEdge.z0], [x, deckEdge.z1]);
    }
    for (let i = 1; i < 16; i++) {
      const z = deckEdge.z0 + (i / 16) * (deckEdge.z1 - deckEdge.z0);
      windPosts.push([deckEdge.x0, z], [deckEdge.x1, z]);
    }
    windPanel('bin-1022581-deck-windscreen-north', 16.8, 20, deckEdge.z0, 0);
    windPanel('bin-1022581-deck-windscreen-south', 16.8, 20, deckEdge.z1, 0);
    windPanel('bin-1022581-deck-windscreen-west', 23.8, deckEdge.x0, -55, Math.PI / 2);
    windPanel('bin-1022581-deck-windscreen-east', 23.8, deckEdge.x1, -55, Math.PI / 2);
    for (const [name, w, x, z, ry] of [
      ['north', 17, 20, deckEdge.z0, 0], ['south', 17, 20, deckEdge.z1, 0],
      ['west', 24, deckEdge.x0, -55, Math.PI / 2], ['east', 24, deckEdge.x1, -55, Math.PI / 2],
    ] as const) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.14), darkMetal);
      topRail.name = `bin-1022581-deck-top-rail-${name}`;
      topRail.position.set(x, deckY + 2.9, z); topRail.rotation.y = ry;
      current.add(topRail);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.2), darkMetal);
      shoe.name = `bin-1022581-deck-windscreen-shoe-${name}`;
      shoe.position.set(x, deckY + 0.52, z); shoe.rotation.y = ry;
      current.add(shoe);
    }
    part('elevator-shafts');
    for (const [i, x] of [16, 24].entries()) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.6, deckY, 2.6), windscreenMat);
      shaft.name = `bin-1022581-elevator-${i + 1}`;
      shaft.position.set(x, deckY / 2, -59);
      current.add(shaft);
    }

    // LED ribbon up the south-west corner.
    part('tower-shaft');
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, H - 18, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    );
    ribbon.name = 'bin-1022581-ribbon';
    ribbon.position.set(13.9, (H - 10) / 2, -15);
    current.add(ribbon);

    // Ball on a tall spire at the roof centre/apex: spire height,
    // not a shifted base, makes it visible from 7th Ave ground.
    // Real ball 12 ft dia; modelled r3.3 m (demo exaggeration) + warm
    // lit-crystal glow so it reads easily at street distance.
    part('ball-spire');
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.5, 27.35, 12), darkMetal,
    );
    mast.name = 'bin-1022581-mast';
    mast.position.set(cx, H + 24.33, cz);
    current.add(mast);
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.3, 2),
      new THREE.MeshStandardMaterial({
        // Waterford crystal: pale/clear triangular panels, subtle
        // internal colour, dark geodesic frame over (ball-core).
        color: 0xfff3d6, emissive: 0xff9a3c, emissiveIntensity: 1.9,
        roughness: 0.12, metalness: 0.05, flatShading: true,
        transparent: true, opacity: 0.98,
      }),
    );
    const ballCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.7, 1),
      new THREE.MeshBasicMaterial({ color: 0xffca7a }),
    );
    ballCore.name = 'bin-1022581-ball-inner-core';
    ballCore.position.set(cx, H + 38, cz);
    current.add(ballCore);
    ball.name = 'bin-1022581-ball';
    ball.position.set(cx, H + 38, cz);
    current.add(ball);

    // ---- 20x detail pass: real geometry, instanced where repeated ----
    const instanced = (
      name: string, geometry: THREE.BufferGeometry,
      material: THREE.Material, matrices: THREE.Matrix4[],
    ): void => {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      mesh.name = name;
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      current.add(mesh);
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
    part('tower-shaft');
    instanced('bin-1022581-window-frames', new THREE.BoxGeometry(1.7, 2.6, 0.18),
      darkMetal, frameMats);
    instanced('bin-1022581-windows', new THREE.BoxGeometry(1.45, 2.35, 0.22),
      new THREE.MeshLambertMaterial({ color: 0x8fb6c9, emissive: 0x2c4656, emissiveIntensity: 0.5 }),
      windowMats);

    // Floor bands / cornices wrapping the shaft every storey.
    const bandMats: THREE.Matrix4[] = [];
    for (let floor = 0; floor < 25; floor++) {
      const y = 3 + floor * 4.1;
      if (y > H - 15) break;
      bandMats.push(m4(cx, y, cz, 0, 1, 1, 1));
    }
    // (bands rendered as thin tier rings below via tier())
    for (let floor = 0; floor < 25; floor++) {
      const y = 3 + floor * 4.1;
      if (y > H - 15) break;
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
    part('sign-tiers');
    instanced('bin-1022581-sign-trusses', new THREE.BoxGeometry(0.22, 18, 0.22),
      darkMetal, trussMats);

    // Windscreen posts at panel joints, aligned shoe-to-rail.
    part('skywalk-deck');
    instanced('bin-1022581-deck-posts', new THREE.CylinderGeometry(0.045, 0.045, 2.42, 6),
      darkMetal, windPosts.map(([x, z]) => m4(x, deckY + 1.68, z)));

    // Storefront doors + mullions at the base, south face.
    const doorMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 7; i++) {
      const [x, z, ry] = edgePoint(southEdge[0], southEdge[1], (i + 0.5) / 7, 0.6);
      doorMats.push(m4(x, 1.8, z, ry));
    }
    part('base-entrance');
    instanced('bin-1022581-doors', new THREE.BoxGeometry(1.6, 3.4, 0.2),
      new THREE.MeshLambertMaterial({ color: 0x6f96a8, emissive: 0x223842, emissiveIntensity: 0.6 }),
      doorMats);

    // Corner piers, roof equipment, mast lattice.
    const pierMats = outer.map(([x, z]) => m4(x, (H - 14) / 2, z, 0, 1, H - 14, 1));
    part('tower-shaft');
    instanced('bin-1022581-piers', new THREE.BoxGeometry(0.7, 1, 0.7), darkMetal, pierMats);
    const roofUnits: [number, number, number, number][] = [
      [16.5, -24, 2.6, 1.8], [27.5, -24, 2.6, 1.8],
    ];
    part('roof-plant');
    roofUnits.forEach(([x, z, w, h], i) => {
      const unit = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), roofMat);
      unit.name = `bin-1022581-roof-unit-${i + 1}`;
      unit.position.set(x, H + h / 2, z);
      current.add(unit);
    });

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
        finMats.push(m4(x, (H - 2) / 2, z, ry, 1, H - 26, 1));
      }
      for (let floor = 0; floor < 25; floor++) {
        const y = 2 + floor * 4.1;
        if (y > H - 15) break;
        const [x, z, ry] = edgePoint(from, to, 0.5, 0.55);
        spandrelMats.push(m4(x, y, z, ry, length, 1, 1));
      }
    }
    part('tower-shaft');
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

    // Ball crystal facets.
    const facetMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 240; i++) {
      const phi = Math.acos(1 - 2 * (i + 0.5) / 240);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      facetMats.push(m4(
        cx + 3.32 * Math.sin(phi) * Math.cos(theta),
        H + 38 + 3.32 * Math.cos(phi),
        cz + 3.32 * Math.sin(phi) * Math.sin(theta),
      ));
    }
    part('ball-spire');
    instanced('bin-1022581-ball-facets', new THREE.OctahedronGeometry(0.09),
      new THREE.MeshStandardMaterial({ color: 0xe8f1f3, emissive: 0x7d93a5, emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.05, flatShading: true }),
      facetMats);

    // Elevator frame grid.
    const elevatorFrameMats: THREE.Matrix4[] = [];
    for (const x of [16, 24]) {
      for (let i = 0; i < 20; i++) elevatorFrameMats.push(m4(x, 2 + i * (deckY / 20), -57.6));
    }
    part('elevator-shafts');
    instanced('bin-1022581-elevator-frames', new THREE.BoxGeometry(2.7, 0.18, 0.18),
      darkMetal, elevatorFrameMats);

    // Lobby glow, canopy supports, parapet railing, roof vents.
    part('base-entrance');
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(15, 3.6, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xffe2ae }));
    lobby.name = 'bin-1022581-lobby';
    lobby.position.set(23.6, 2, -13.9);
    current.add(lobby);
    const supportMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 6; i++) supportMats.push(m4(17.6 + i * 2.4, 2, -11.4));
    instanced('bin-1022581-canopy-supports', new THREE.CylinderGeometry(0.09, 0.09, 4, 8),
      darkMetal, supportMats);
    const parapetMats: THREE.Matrix4[] = [];
    for (const [, from, to] of edges) {
      const length = Math.hypot(to[0]-from[0], to[1]-from[1]);
      const n = Math.round(length / 4.5);
      for (let i = 0; i <= n; i++) {
        const [x, z, ry] = edgePoint(from, to, i / n, 0);
        parapetMats.push(m4(cx + (x - cx) * 0.79, H + 0.4, cz + (z - cz) * 0.79, ry));
      }
    }
    part('roof-plant');
    instanced('bin-1022581-parapet-posts', new THREE.BoxGeometry(0.09, 0.8, 0.09),
      darkMetal, parapetMats);
    const ventMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 4; i++) ventMats.push(m4(17.5 + i * 3, H + 0.7, -20.5));
    instanced('bin-1022581-roof-vents', new THREE.CylinderGeometry(0.45, 0.55, 1.6, 10),
      roofMat, ventMats);

    // ---- Reference-driven corrections (docs/reference/one-times-square) ----
    // Hero screen: ONE huge vertical LED on south face centre-right.
    part('hero-screen');
    const hero = new THREE.Mesh(new THREE.BoxGeometry(11, 62, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x14181d }));
    hero.name = 'bin-1022581-hero-screen';
    hero.position.set(27.5, 52, -13.7);
    current.add(hero);
    // Projecting glass elevator shaft, south-west, full height.
    part('elevator-shafts');
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.2, H - 6, 3.2), windscreenMat);
    shaft.name = 'bin-1022581-elevator-shaft-sw';
    shaft.position.set(17.5, (H - 6) / 2, -13.2);
    current.add(shaft);
    const shaftFrameMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 26; i++) shaftFrameMats.push(m4(17.5, 2 + i * 3.8, -11.55));
    instanced('bin-1022581-shaft-frames', new THREE.BoxGeometry(3.3, 0.22, 0.22),
      darkMetal, shaftFrameMats);
    // Green zipper ticker wrapping at low level + red name sign low-left.
    part('zipper-tickers');
    const ticker = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.1, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x39d353 }));
    ticker.name = 'bin-1022581-ticker-green';
    ticker.position.set(23.6, 10.5, -13.8);
    current.add(ticker);
    const redSign = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.5, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xd92323 }));
    redSign.name = 'bin-1022581-name-sign-red';
    redSign.position.set(18.5, 16, -13.8);
    current.add(redSign);
    // Skywalk central glass-floor cutout: frame + inner railing.
    part('skywalk-deck');
    const cutFrame = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 14), darkMetal);
    cutFrame.name = 'bin-1022581-deck-cutout-frame';
    cutFrame.position.set(20, deckY + 0.38, -55); cutFrame.scale.set(1, 0.35, 1); cutFrame.visible = false;
    current.add(cutFrame);
    const cutGlass = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 13.4), windscreenMat);
    cutGlass.name = 'bin-1022581-deck-cutout-glass';
    cutGlass.position.set(20, deckY + 0.56, -55); cutGlass.visible = false;
    current.add(cutGlass);
    // Inner glass railing around cutout: panels + posts + top rail.
    for (const [seg, w, x, z, ry] of [
      ['north', 8.6, 20, -61.8, 0], ['south', 8.6, 20, -48.2, 0],
      ['west', 13.6, 15.7, -55, Math.PI / 2], ['east', 13.6, 24.3, -55, Math.PI / 2],
    ] as const) {
      const panelMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, 0.07), windscreenMat);
      panelMesh.name = `bin-1022581-deck-inner-glass-${seg}`;
      panelMesh.position.set(x, deckY + 1.0, z); panelMesh.rotation.y = ry;
      current.add(panelMesh);
      const innerRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, 0.13), darkMetal);
      innerRail.name = `bin-1022581-deck-inner-rail-${seg}`;
      innerRail.position.set(x, deckY + 1.56, z); innerRail.rotation.y = ry;
      current.add(innerRail);
    }
    const innerPostMats: THREE.Matrix4[] = [];
    for (let i = 0; i <= 6; i++) {
      innerPostMats.push(m4(15.7 + i * 1.43, deckY + 1.0, -61.8));
      innerPostMats.push(m4(15.7 + i * 1.43, deckY + 1.0, -48.2));
    }
    for (let i = 1; i < 10; i++) {
      innerPostMats.push(m4(15.7, deckY + 1.0, -61.8 + i * 1.36));
      innerPostMats.push(m4(24.3, deckY + 1.0, -61.8 + i * 1.36));
    }
    instanced('bin-1022581-deck-inner-posts', new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
      darkMetal, innerPostMats);
    // Pale segmented fascia (reference: smooth light panels with
    // vertical seams) flush with deck edges, no corner overlaps.
    const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xb9bcbe, roughness: 0.55, metalness: 0.25 });
    for (const [seg, w, x, z, ry] of [
      ['north', 17, 20, -67.02, 0], ['south', 17, 20, -42.98, 0],
      ['west', 24, 11.48, -55, Math.PI / 2], ['east', 24, 28.52, -55, Math.PI / 2],
    ] as const) {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, 0.18), fasciaMat);
      fascia.name = `bin-1022581-deck-fascia-${seg}`;
      fascia.position.set(x, deckY - 0.22, z); fascia.rotation.y = ry;
      current.add(fascia);
    }
    const seamMats: THREE.Matrix4[] = [];
    for (let i = 1; i < 8; i++) {
      seamMats.push(m4(11.5 + i * 2.125, deckY - 0.22, -67.13));
      seamMats.push(m4(11.5 + i * 2.125, deckY - 0.22, -42.87));
    }
    for (let i = 1; i < 11; i++) {
      seamMats.push(m4(11.37, deckY - 0.22, -67 + i * 2.18, Math.PI / 2));
      seamMats.push(m4(28.63, deckY - 0.22, -67 + i * 2.18, Math.PI / 2));
    }
    instanced('bin-1022581-deck-fascia-seams', new THREE.BoxGeometry(0.07, 1.15, 0.05),
      darkMetal, seamMats);
    // Flush transverse beams under deck + two angled supports to tower.
    const beamMats: THREE.Matrix4[] = [];
    for (const x of [12.8, 14.6, 25.4, 27.2]) beamMats.push(m4(x, deckY - 0.62, -55, 0, 1, 1, 1));
    instanced('bin-1022581-deck-beams-side', new THREE.BoxGeometry(0.3, 0.5, 23.6),
      darkMetal, beamMats);
    const beamMats2: THREE.Matrix4[] = [];
    for (let i = 0; i <= 4; i++) {
      beamMats2.push(m4(16.5 + i * 1.75, deckY - 0.62, -64.4));
      beamMats2.push(m4(16.5 + i * 1.75, deckY - 0.62, -45.6));
    }
    instanced('bin-1022581-deck-beams-ends', new THREE.BoxGeometry(0.3, 0.5, 5.0),
      darkMetal, beamMats2);
    for (const x of [15, 25]) {
      const from = new THREE.Vector3(x, deckY - 7, -57.5);
      const to = new THREE.Vector3(x, deckY - 0.8, -65.5);
      const len = from.distanceTo(to);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, len, 10), darkMetal);
      strut.name = `bin-1022581-deck-support-${x}`;
      strut.position.copy(from).add(to).multiplyScalar(0.5);
      strut.lookAt(to); strut.rotateX(Math.PI / 2);
      current.add(strut);
    }
    // Recessed glass at bottom of opening + inner frame walls.
    const cutWell = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 13.6),
      new THREE.MeshStandardMaterial({ color: 0x9fc8d4, roughness: 0.15, metalness: 0.2,
        emissive: 0x39525e, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 }));
    cutWell.name = 'bin-1022581-deck-cutout-well-glass';
    cutWell.position.set(20, deckY - 0.95, -55);
    current.add(cutWell);
    for (const [seg, w, d, x, z] of [
      ['west', 0.18, 13.6, 15.7, -55], ['east', 0.18, 13.6, 24.3, -55],
      ['north', 8.6, 0.18, 20, -61.8], ['south', 8.6, 0.18, 20, -48.2],
    ] as const) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.35, d), darkMetal);
      wall.name = `bin-1022581-deck-cutout-wall-${seg}`;
      wall.position.set(x, deckY - 0.3, z);
      current.add(wall);
    }
    const underSign = new THREE.Mesh(new THREE.BoxGeometry(14, 1.7, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x101418 }));
    underSign.name = 'bin-1022581-deck-underside-sign';
    underSign.position.set(20, deckY - 1.25, -65.6);
    underSign.rotation.x = -0.62;
    current.add(underSign);

    // ---- Round 2 reference corrections ----
    // Stepped pyramid crown tiers.
    part('crown');
    tier('bin-1022581-crown-step-1', 0.72, H, H + 4, darkGlass);
    tier('bin-1022581-crown-step-2', 0.55, H + 4, H + 7.5, darkGlass);
    tier('bin-1022581-crown-step-3', 0.38, H + 7.5, H + 10.5, darkGlass);
    part('ball-spire');
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 3.4, 8), darkMetal);
    finial.name = 'bin-1022581-finial';
    finial.position.set(cx, H + 42.4, cz);
    current.add(finial);
    // Overhanging terrace ring below crown.
    part('crown');
    tier('bin-1022581-terrace-ring', 1.03, H - 7.2, H - 5.9, darkMetal);
    // West hero screen (tall black panel).
    part('west-screen');
    const [wx, wz, wry] = edgePoint(west[0], west[1], 0.5, 0.9);
    const westScreen = new THREE.Mesh(new THREE.BoxGeometry(16, 44, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x0d0f12 }));
    westScreen.name = 'bin-1022581-west-screen';
    westScreen.position.set(wx, 38, wz);
    westScreen.rotation.y = wry;
    current.add(westScreen);
    // Orange corner ticker + purple entrance ribbon.
    part('zipper-tickers');
    const orangeTicker = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xf26a1b }));
    orangeTicker.name = 'bin-1022581-ticker-orange';
    orangeTicker.position.set(23.6, 8.6, -13.75);
    orangeTicker.visible = false; current.add(orangeTicker);
    part('base-entrance');
    const purpleRibbon = new THREE.Mesh(new THREE.BoxGeometry(19, 0.8, 1.6),
      new THREE.MeshBasicMaterial({ color: 0x7a4fd0 }));
    purpleRibbon.name = 'bin-1022581-entrance-ribbon';
    purpleRibbon.position.set(23.6, 5.2, -13.2);
    purpleRibbon.visible = false; current.add(purpleRibbon);
    // Grated ball platform at crown apex (reference: compact steel
    // platform + catwalk railing around mast, braces to collar).
    part('ball-spire');
    const platform = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.28, 9.5),
      new THREE.MeshLambertMaterial({ color: 0x565d63 }));
    platform.name = 'bin-1022581-roof-platform';
    platform.position.set(cx, H + 10.65, cz);
    current.add(platform);
    const grateMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 14; i++) grateMats.push(m4(cx - 3.25 + i * 0.5, H + 10.82, cz));
    for (const [dx, dz] of [[-3.2, -4.2], [3.2, -4.2], [-3.2, 4.2], [3.2, 4.2]] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), darkMetal);
      leg.name = `bin-1022581-platform-leg-${dx}-${dz}`;
      leg.position.set(cx + dx, H + 10.5, cz + dz);
      current.add(leg);
    }
    instanced('bin-1022581-platform-grate', new THREE.BoxGeometry(0.14, 0.06, 9.3),
      darkMetal, grateMats);
    for (const [dx, dz] of [[-3.4, -4.4], [3.4, -4.4], [-3.4, 4.4], [3.4, 4.4]] as const) {
      const from = new THREE.Vector3(cx + dx, H + 10.8, cz + dz);
      const to = new THREE.Vector3(cx, H + 21, cz);
      const len = from.distanceTo(to);
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 8), darkMetal);
      brace.name = `bin-1022581-mast-brace-${dx}-${dz}`;
      brace.position.copy(from).add(to).multiplyScalar(0.5);
      brace.lookAt(to);
      brace.rotateX(Math.PI / 2);
      current.add(brace);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 24), darkMetal);
    collar.name = 'bin-1022581-mast-collar';
    collar.position.set(cx, H + 21, cz);
    collar.rotation.x = Math.PI / 2;
    current.add(collar);
    const collar2 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 24), darkMetal);
    collar2.name = 'bin-1022581-mast-collar-upper';
    collar2.position.set(cx, H + 30, cz);
    collar2.rotation.x = Math.PI / 2;
    current.add(collar2);
    const railPostMats: THREE.Matrix4[] = [];
    for (let i = 0; i <= 6; i++) {
      railPostMats.push(m4(cx - 3.6 + i * 1.2, H + 11.35, cz - 4.6));
      railPostMats.push(m4(cx - 3.6 + i * 1.2, H + 11.35, cz + 4.6));
    }
    for (let i = 1; i < 8; i++) {
      railPostMats.push(m4(cx - 3.6, H + 11.35, cz - 4.6 + i * 1.15));
      railPostMats.push(m4(cx + 3.6, H + 11.35, cz - 4.6 + i * 1.15));
    }
    instanced('bin-1022581-catwalk-posts', new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6),
      darkMetal, railPostMats);
    for (const [name, w, d, x, z, y] of [
      ['north', 7.3, 0.07, cx, cz - 4.6, H + 11.95], ['south', 7.3, 0.07, cx, cz + 4.6, H + 11.95],
      ['west', 0.07, 9.3, cx - 3.6, cz, H + 11.95], ['east', 0.07, 9.3, cx + 3.6, cz, H + 11.95],
      ['north-mid', 7.3, 0.05, cx, cz - 4.6, H + 11.4], ['south-mid', 7.3, 0.05, cx, cz + 4.6, H + 11.4],
      ['west-mid', 0.05, 9.3, cx - 3.6, cz, H + 11.4], ['east-mid', 0.05, 9.3, cx + 3.6, cz, H + 11.4],
    ] as const) {
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), darkMetal);
      railBar.name = `bin-1022581-catwalk-rail-${name}`;
      railBar.position.set(x, y, z);
      current.add(railBar);
    }
    const rungMats: THREE.Matrix4[] = [];
    for (let i = 0; i < 26; i++) rungMats.push(m4(cx + 0.5, H + 11 + i * 0.55, cz));
    instanced('bin-1022581-mast-ladder-rungs', new THREE.BoxGeometry(0.07, 0.07, 0.5),
      darkMetal, rungMats);
    for (const dz of [-0.25, 0.25]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 14.3, 0.07), darkMetal);
      rail.name = `bin-1022581-mast-ladder-rail-${dz}`;
      rail.position.set(cx + 0.5, H + 18.15, cz + dz);
      current.add(rail);
    }
    // Darken ball facets toward crystal red/white geodesic read.
    const ballGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(3.34, 2),
      new THREE.MeshBasicMaterial({ color: 0x2a2d30, wireframe: true }));
    ballGlow.name = 'bin-1022581-ball-core';
    ballGlow.position.set(cx, H + 38, cz);
    current.add(ballGlow);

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
      c.fillStyle = '#0d1116'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.fillStyle = '#ffffff'; c.font = 'bold 64px system-ui';
      c.fillText('one', 36, 100); c.fillText('times', 36, 170); c.fillText('square', 36, 240);
      c.fillStyle = '#d92323'; c.beginPath();
      c.arc(256, c.canvas.height * 0.42, 105, 0, Math.PI * 2); c.fill();
      c.save();
      c.translate(120, c.canvas.height * 0.88); c.rotate(-Math.PI / 2);
      c.fillStyle = '#ffffff'; c.font = 'bold 92px system-ui';
      c.fillText('RESERVE NOW', 0, 0);
      c.restore();
      c.fillStyle = '#ffffff'; c.font = 'bold 46px system-ui';
      c.fillText('OPENING', 190, c.canvas.height * 0.72);
      c.fillText('2025', 190, c.canvas.height * 0.72 + 58);
      c.font = '34px system-ui';
      c.fillText('onetimessquare.com', 150, c.canvas.height - 70);
    });
    part('hero-screen');
    const heroArtMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 61), heroArt);
    heroArtMesh.name = 'bin-1022581-hero-art';
    heroArtMesh.position.set(27.5, 52, -13.38);
    current.add(heroArtMesh);
    // North terrace slab (17th floor) + deck space truss.
    part('north-terrace');
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(13.1, 0.55, 12.1),
      new THREE.MeshStandardMaterial({ color: 0x9fb6b4, roughness: 0.8 }));
    terrace.name = 'bin-1022581-north-terrace';
    terrace.position.set(20, 66.5, -58);
    current.add(terrace);
    const terraceFascia = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.7, 12.3),
      new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.55, metalness: 0.25 }));
    terraceFascia.name = 'bin-1022581-north-terrace-fascia';
    terraceFascia.position.set(20, 66.05, -58);
    current.add(terraceFascia);
    for (const [seg, w, x, z, ry] of [
      ['north', 13.1, 20, -63.95, 0],
      ['west', 12.1, 13.55, -58, Math.PI / 2], ['east', 12.1, 26.45, -58, Math.PI / 2],
    ] as const) {
      const railGlass = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, 0.07), windscreenMat);
      railGlass.name = `bin-1022581-north-terrace-rail-${seg}`;
      railGlass.position.set(x, 67.3, z); railGlass.rotation.y = ry;
      current.add(railGlass);
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, 0.13), darkMetal);
      railTop.name = `bin-1022581-north-terrace-rail-top-${seg}`;
      railTop.position.set(x, 67.86, z); railTop.rotation.y = ry;
      current.add(railTop);
    }
    const terracePostMats: THREE.Matrix4[] = [];
    for (let i = 0; i <= 8; i++) terracePostMats.push(m4(13.55 + i * 1.61, 67.3, -63.95));
    for (let i = 1; i < 8; i++) {
      terracePostMats.push(m4(13.55, 67.3, -63.95 + i * 1.49));
      terracePostMats.push(m4(26.45, 67.3, -63.95 + i * 1.49));
    }
    instanced('bin-1022581-north-terrace-posts', new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
      darkMetal, terracePostMats);
    for (const x of [15.5, 24.5]) {
      const from = new THREE.Vector3(x, 60.5, -57.5);
      const to = new THREE.Vector3(x, 65.8, -62.5);
      const len = from.distanceTo(to);
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 10), darkMetal);
      bracket.name = `bin-1022581-north-terrace-bracket-${x}`;
      bracket.position.copy(from).add(to).multiplyScalar(0.5);
      bracket.lookAt(to); bracket.rotateX(Math.PI / 2);
      current.add(bracket);
    }
    // Year numerals under ball.
    part('crown');
    const numerals = new THREE.Mesh(new THREE.BoxGeometry(7, 1.8, 0.35),
      screenArt('numerals', 9, 2.2, (c) => {
        c.fillStyle = '#101418'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        c.fillStyle = '#ffe3a0'; c.font = 'bold 150px system-ui';
        c.textAlign = 'center';
        c.fillText(String(new Date().getFullYear() + 1), c.canvas.width / 2, c.canvas.height * 0.78);
      }));
    numerals.name = 'bin-1022581-year-numerals';
    numerals.position.set(23, H + 2, -20.85);
    for (const dx of [-2.6, 2.6]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.5), darkMetal);
      strut.name = `bin-1022581-year-numerals-strut-${dx}`;
      strut.position.set(23 + dx, H + 2, -21.1);
      current.add(strut);
    }
    current.add(numerals);
    // Correct ticker heights: blue 4ft base ticker, green 3ft marquee.
    part('zipper-tickers');
    const blueTicker = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.2, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x1b3fae }));
    blueTicker.name = 'bin-1022581-ticker-blue';
    blueTicker.position.set(23.6, 5.9, -13.8);
    current.add(blueTicker);
    const textPlane = (name: string, w: number, h: number, x: number, y: number, z: number,
      bg: string, fg: string, text: string, fontPx: number): void => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        screenArt(name, w, h, (c) => {
          c.fillStyle = bg; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
          c.fillStyle = fg; c.font = `bold ${fontPx}px system-ui`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          const lines = text.split('\n');
          lines.forEach((line, i) => c.fillText(line, c.canvas.width / 2,
            c.canvas.height * (i + 0.5) / lines.length));
        }));
      mesh.name = name;
      mesh.position.set(x, y, z);
      current.add(mesh);
    };
    textPlane('bin-1022581-name-sign-text', 5.3, 4.3, 18.5, 16, -13.56,
      '#d92323', '#ffffff', 'one\ntimes\nsquare', 92);
    textPlane('bin-1022581-ticker-green-text', 19.3, 1.05, 23.6, 10.5, -13.56,
      '#39d353', '#062b10', 'BUY TICKETS NOW · SKYWALK NOW OPEN', 20);
    textPlane('bin-1022581-ticker-blue-text', 19.3, 1.15, 23.6, 5.9, -13.56,
      '#1b3fae', '#ffffff', 'onetimessquare.com', 22);
    // West screen lettering, proud of west panel.
    part('west-screen');
    const [wtx, wtz, wtry] = edgePoint(west[0], west[1], 0.5, 1.45);
    const westText = new THREE.Mesh(new THREE.BoxGeometry(15, 42, 0.3),
      screenArt('west', 15, 42, (c) => {
        c.fillStyle = '#0d0f12'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        c.fillStyle = '#ffffff'; c.font = 'bold 58px system-ui'; c.textAlign = 'center';
        c.fillText('home to the', c.canvas.width / 2, c.canvas.height * 0.32);
        c.fillText("New Year's", c.canvas.width / 2, c.canvas.height * 0.42);
        c.fillText('Eve Ball', c.canvas.width / 2, c.canvas.height * 0.52);
        c.fillStyle = '#d92323'; c.beginPath();
        c.arc(c.canvas.width / 2, c.canvas.height * 0.68, 80, 0, Math.PI * 2); c.fill();
      }));
    westText.name = 'bin-1022581-west-screen-text';
    westText.position.set(wtx, 38, wtz);
    westText.rotation.y = wtry;
    current.add(westText);
    part('skywalk-deck');
    const deckTopMat = new THREE.MeshStandardMaterial({ color: 0xd8d5cc, roughness: 0.85 });
    for (const [seg, w, d, x, z] of deckSegs) {
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(w - 0.15, 0.12, d - 0.15), deckTopMat);
      segMesh.name = `bin-1022581-deck-top-${seg}`;
      segMesh.position.set(x, deckY + 0.42, z);
      current.add(segMesh);
    }
    const underText = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 1.55),
      screenArt('under', 13.5, 1.1, (c) => {
        c.fillStyle = '#101418'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        c.fillStyle = '#ffffff'; c.font = 'bold 30px system-ui';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('one times square', c.canvas.width / 2, c.canvas.height / 2);
      }));
    underText.name = 'bin-1022581-deck-underside-text';
    underText.position.set(20, deckY - 1.38, -65.82);
    underText.rotation.set(-0.62, Math.PI, 0);
    current.add(underText);
  }
}
