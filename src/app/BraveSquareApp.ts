import * as THREE from 'three';
import { BuildingLayer } from '../city/BuildingLayer.ts';
import { CollisionWorld } from '../city/CollisionWorld.ts';
import { Ground } from '../city/Ground.ts';
import { ProceduralCity } from '../city/ProceduralCity.ts';
import { StreetNetwork } from '../city/StreetNetwork.ts';
import { locationLabel } from '../city/grid.ts';
import {
  ALL_BUILDINGS,
  CORE_BUILDINGS,
  GAP_FILLER_BUILDINGS,
  OUTSIDE_BUILDINGS,
} from '../buildings/registry.ts';
import { footprintCentroid } from '../core/geometry.ts';
import { FirstPersonController } from '../player/FirstPersonController.ts';
import { OverviewController } from '../player/OverviewController.ts';
import { TouchControls } from '../player/TouchControls.ts';
import { HudElement } from '../ui/HudElement.ts';
import { MinimapElement } from '../ui/MinimapElement.ts';

/**
 * Brave Square v1: first-person Times Square massing model.
 * Rendering: antialiased WebGL, pixel ratio clamped to 2, hemisphere +
 * directional light, linear fog, ACES tone mapping. No shadows in v1
 * (700 extruded buildings + instanced backdrop stay cheap without them).
 */
export class BraveSquareApp {
  #renderer: THREE.WebGLRenderer;
  #scene = new THREE.Scene();
  #camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  #clock = new THREE.Clock();
  #player: FirstPersonController;
  #overview: OverviewController;
  #touch = new TouchControls();
  #collision: CollisionWorld;
  #hud = new HudElement();
  #minimap = new MinimapElement();
  #mode: 'walk' | 'overview' = 'walk';
  #started = false;
  #hudTimer = 0;
  #ground!: Ground;
  #streets!: StreetNetwork;
  #buildingLayers: BuildingLayer[] = [];
  #isolated = false;
  #layers = new Map<string, { group: THREE.Group; label: string }>();
  #namedCore = CORE_BUILDINGS.filter((r) => r.name).map((record) => ({
    record,
    centroid: footprintCentroid(record.footprint),
  }));

  constructor(container: HTMLElement) {
    // Logarithmic depth: flat ground layers centimetres apart must not
    // z-fight when viewed from fly/overview altitude hundreds of metres
    // away, which a conventional depth buffer cannot resolve.
    this.#renderer = new THREE.WebGLRenderer({
      antialias: true,
      logarithmicDepthBuffer: true,
    });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.#renderer.setSize(window.innerWidth, window.innerHeight);
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.toneMappingExposure = 1.05;
    container.append(this.#renderer.domElement, this.#hud, this.#minimap, this.#touch.element);

    this.#scene.background = new THREE.Color(0xa8c6d8);
    this.#scene.fog = new THREE.Fog(0xa8c6d8, 420, 2600);
    // Near/far kept as tight as the scene allows for depth precision:
    // flat ground layers z-fight at altitude with a 0.1/6500 frustum.
    this.#camera = new THREE.PerspectiveCamera(
      68,
      window.innerWidth / window.innerHeight,
      0.3,
      4500,
    );

    const hemisphere = new THREE.HemisphereLight(0xdfeaf2, 0x8a8f84, 1.15);
    hemisphere.name = 'hemisphere-light';
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.9);
    sun.name = 'sun';
    sun.position.set(-420, 640, 260);
    this.#scene.add(hemisphere, sun);

    this.#ground = new Ground().addTo(this.#scene);
    this.#streets = new StreetNetwork().addTo(this.#scene);
    // Building-type layers, toggleable with keys 1-4 (see keydown).
    const layers: [string, string, { group: THREE.Group }][] = [
      ['core', 'Core', new BuildingLayer('core-buildings', CORE_BUILDINGS, true)],
      ['outside', 'Outside', new BuildingLayer('outside-buildings', OUTSIDE_BUILDINGS, false)],
      ['filler', 'Filler', new BuildingLayer('gap-filler-buildings', GAP_FILLER_BUILDINGS, true)],
      ['generated', 'Generated', new ProceduralCity()],
    ];
    for (const [key, label, layer] of layers) {
      if (layer instanceof BuildingLayer) this.#buildingLayers.push(layer);
      layer.group.name = key;
      this.#scene.add(layer.group);
      this.#layers.set(key, { group: layer.group, label });
    }

    this.#collision = new CollisionWorld(ALL_BUILDINGS);
    this.#player = new FirstPersonController(this.#renderer.domElement);
    this.#overview = new OverviewController(this.#renderer.domElement);
    this.#touch.onLook = (dx, dy) => {
      if (this.#mode === 'walk') this.#player.look(dx, dy);
    };
    this.#touch.onToggleFly = () => {
      if (this.#mode === 'walk') this.#toggleFly();
    };

    this.#hud.addEventListener('brave-start', () => this.#start());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.#renderer.domElement;
      if (
        !locked &&
        this.#started &&
        this.#mode === 'walk' &&
        !this.#hud.debugVisible
      ) {
        this.#hud.showOverlay(true);
      }
    });
    // Clicking the canvas after using the debug HUD copy button re-locks.
    this.#renderer.domElement.addEventListener('click', () => {
      if (
        this.#started &&
        this.#mode === 'walk' &&
        this.#hud.debugVisible &&
        document.pointerLockElement !== this.#renderer.domElement &&
        matchMedia('(pointer: fine)').matches
      ) {
        this.#renderer.domElement.requestPointerLock();
      }
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyV' || event.code === 'Tab') {
        event.preventDefault();
        this.#toggleMode();
      } else if (event.code === 'KeyM') {
        this.#minimap.toggle();
      } else if (event.code === 'KeyF' && !event.repeat) {
        if (this.#mode === 'walk') this.#toggleFly();
      } else if (event.code === 'Backquote' && !event.repeat) {
        // Debug/development HUD. Opening it releases pointer lock so the
        // copy button is clickable; click the canvas to re-lock.
        const visible = this.#hud.toggleDebug();
        if (visible && document.pointerLockElement) {
          document.exitPointerLock();
        }
      } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code) && !event.repeat) {
        const keys = ['core', 'outside', 'filler', 'generated'];
        this.#toggleLayer(keys[Number(event.code.slice(-1)) - 1]!);
      } else if (event.code === 'KeyR') {
        this.#player.reset();
        this.#hud.setMode('walk');
        this.#touch.setFlying(false);
      }
    });
    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight;
      if (this.#camera instanceof THREE.PerspectiveCamera) {
        this.#camera.aspect = aspect;
      } else {
        // Orthographic review/section: keep vertical extent, refit width.
        this.#camera.left = -this.#camera.top * aspect;
        this.#camera.right = this.#camera.top * aspect;
      }
      this.#camera.updateProjectionMatrix();
      this.#renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.#applyUrlView();
    this.#player.applyToCamera(this.#camera);
    this.#renderer.setAnimationLoop(() => this.#frame());
  }

  /**
   * Deep-link view: ?x=&z=&y=&heading=&pitch=&fly=1 places the player
   * (metres/degrees, debug-HUD conventions) and skips the start overlay.
   * Lets a debug paste be shared/reproduced as a URL and screenshot.
   */
  #applyUrlView(): void {
    const params = new URLSearchParams(window.location.search);
    for (const key of (params.get('hide') ?? '').split(',')) {
      const layer = this.#layers.get(key.trim());
      if (layer) layer.group.visible = false;
    }
    this.#hud.setLayerState(this.#layerState());
    const isolate = params.get('building');
    if (isolate) this.#isolateBuilding(isolate);
    if (!params.has('x') && !params.has('z')) return;
    const num = (key: string, fallback: number): number => {
      const value = Number(params.get(key));
      return params.has(key) && Number.isFinite(value) ? value : fallback;
    };
    this.#player.x = num('x', this.#player.x);
    this.#player.z = num('z', this.#player.z);
    this.#player.y = num('y', this.#player.y);
    this.#player.heading = (num('heading', 0) * Math.PI) / 180;
    this.#player.pitch = (num('pitch', 0) * Math.PI) / 180;
    if (params.get('fly') === '1') {
      this.#player.flying = true;
      this.#hud.setMode('fly');
      this.#touch.setFlying(true);
    }
    this.#started = true;
    this.#hud.showOverlay(false);
  }

  /**
   * Building isolation page: ?building=<id> shows only that building
   * (no ground, streets, neighbours, or backdrop) on a plain disc,
   * camera framed on it — for designing/reviewing one building
   * without obstruction. Drag to look, F to fly around it.
   */
  #isolateBuilding(id: string): void {
    const building = this.#buildingLayers
      .flatMap((layer) => layer.buildings)
      .find((b) => b.record.id === id);
    if (!building) return;
    this.#isolated = true;
    this.#ground.group.visible = false;
    this.#streets.group.visible = false;
    for (const layer of this.#layers.values()) layer.group.visible = true;
    for (const other of this.#buildingLayers.flatMap((l) => l.buildings)) {
      other.group.visible = other === building;
    }
    const generated = this.#layers.get('generated');
    if (generated) generated.group.visible = false;
    const centroid = footprintCentroid(building.record.footprint);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(60, 48),
      new THREE.MeshLambertMaterial({ color: 0xb9bcb6 }),
    );
    disc.name = 'isolation-disc';
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(centroid.x, -0.01, centroid.z);
    this.#scene.add(disc);
    const dist = Math.max(60, building.record.heightM * 1.5);
    this.#player.x = centroid.x;
    this.#player.z = centroid.z + dist;
    this.#player.y = building.record.heightM * 0.55;
    this.#player.heading = 0;
    this.#player.pitch = -0.08;
    this.#player.flying = true;
    this.#hud.setMode('fly');
    this.#touch.setFlying(true);
    this.#started = true;
    this.#hud.showOverlay(false);
    document.title = `${building.record.name ?? id} — Brave Square`;
    // Orthographic review: ?building=<id>&ortho=1&view=<0|45|...|315|top>
    // view 0 = south elevation, increasing clockwise (45 SE, 90 E...).
    const params = new URLSearchParams(window.location.search);
    // Wireframe review: &wire=1 (with ortho/group/section modes)
    // replaces mesh materials with a dark wireframe material so
    // the actual geometry/mesh density can be inspected, e.g.
    // ?building=<id>&ortho=1&view=90&wire=1 for a wireframe
    // east (front) elevation. Review-only; scene/exports unaffected.
    if (params.get('wire') === '1') {
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x3a4148, wireframe: true,
        transparent: true, opacity: 0.85,
      });
      building.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.material = wireMat;
      });
    }
    // Distinct-part review: ?building=<id>&group=<part>&az=&el=
    // renders one named part group alone (group=all frames the whole
    // building), 3/4 view, camera fitted tight to its bounding box.
    // az = compass direction the camera sits in (0 N, 90 E), el =
    // elevation degrees above the part centre.
    const groupName = params.get('group');
    if (groupName) {
      const target = groupName === 'all'
        ? building.group
        : building.group.children.find(
            (c) => c.name === `${id}-${groupName}` || c.name === groupName,
          );
      if (target) {
        if (target !== building.group) {
          for (const child of building.group.children) {
            child.visible = child === target;
          }
        }
        disc.visible = false;
        this.#scene.background = new THREE.Color(0xffffff);
        this.#scene.fog = null;
        this.#hud.style.display = 'none';
        this.#minimap.style.display = 'none';
        this.#touch.element.style.display = 'none';
        const bbox = new THREE.Box3().setFromObject(target);
        const centre = bbox.getCenter(new THREE.Vector3());
        const az = ((Number(params.get('az') ?? 45)) * Math.PI) / 180;
        const el = ((Number(params.get('el') ?? 28)) * Math.PI) / 180;
        const dir = new THREE.Vector3(
          Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el),
        );
        const right = new THREE.Vector3().crossVectors(
          dir, new THREE.Vector3(0, 1, 0),
        ).normalize();
        const up = new THREE.Vector3().crossVectors(right, dir).normalize();
        const tanV = Math.tan((68 / 2) * Math.PI / 180);
        const tanH = tanV * (window.innerWidth / window.innerHeight);
        let dist = 1;
        for (const x of [bbox.min.x, bbox.max.x])
          for (const y of [bbox.min.y, bbox.max.y])
            for (const z of [bbox.min.z, bbox.max.z]) {
              const rel = new THREE.Vector3(x, y, z).sub(centre);
              const depth = rel.dot(dir);
              dist = Math.max(
                dist,
                depth + Math.abs(rel.dot(right)) / tanH,
                depth + Math.abs(rel.dot(up)) / tanV,
              );
            }
        dist *= 1.06;
        this.#player.x = centre.x + dir.x * dist;
        this.#player.z = centre.z + dir.z * dist;
        this.#player.y = centre.y + dir.y * dist - this.#player.eyeHeight;
        this.#player.heading = Math.atan2(-dir.x, dir.z);
        this.#player.pitch = -el;
      }
    }
    if (params.get('ortho') === '1') {
      const pts = building.record.footprint.flatMap((poly) => poly.outer);
      const diag = Math.hypot(
        Math.max(...pts.map((q) => q[0])) - Math.min(...pts.map((q) => q[0])),
        Math.max(...pts.map((q) => q[1])) - Math.min(...pts.map((q) => q[1])),
      );
      const bbox = new THREE.Box3().setFromObject(building.group);
      const half = Math.max(
        building.record.heightM * 0.58, diag * 0.62,
        (bbox.max.y - bbox.min.y) * 0.54,
      );
      const aspect = window.innerWidth / window.innerHeight;
      this.#camera = new THREE.OrthographicCamera(
        -half * aspect, half * aspect, half, -half, 1, 2000,
      );
      this.#scene.background = new THREE.Color(0xffffff);
      this.#scene.fog = null;
      disc.visible = false;
      this.#hud.style.display = 'none';
      this.#minimap.style.display = 'none';
      this.#touch.element.style.display = 'none';
      const view = params.get('view') ?? '0';
      const dist = 600;
      if (view === 'top') {
        this.#player.x = centroid.x;
        this.#player.z = centroid.z;
        this.#player.y = dist;
        this.#player.heading = 0;
        this.#player.pitch = -Math.PI / 2;
      } else {
        const theta = (Number(view) * Math.PI) / 180;
        this.#player.x = centroid.x + dist * Math.sin(theta);
        this.#player.z = centroid.z + dist * Math.cos(theta);
        this.#player.y = (bbox.min.y + bbox.max.y) / 2 - this.#player.eyeHeight;
        this.#player.heading = -theta;
        this.#player.pitch = 0;
      }
    }
    // Cross-section review: ?building=<id>&section=1
    // Default section=1/ew cuts east-west through the building
    // centre (plane z = centre, near/north half clipped away,
    // orthographic camera north of the cut looking south, so
    // grid-east is screen-left — matching published Marriott
    // section drawings). section=ns cuts north-south through the
    // centre (plane x = centre, west half clipped, camera west
    // looking east, grid-north screen-left). &cut=<metres>
    // offsets the cut plane from the centre (+z for ew, +x for
    // ns). A named 10 m grid + cut outline are drawn in the cut
    // plane. Materials are cloned DoubleSide with the clipping
    // plane so hollow model interiors read as a section; this is
    // review-only and does not affect the scene/exports.
    const section = params.get('section');
    if (section === '1' || section === 'ew' || section === 'ns') {
      const ns = section === 'ns';
      const bbox = new THREE.Box3().setFromObject(building.group);
      const centre = bbox.getCenter(new THREE.Vector3());
      const size = bbox.getSize(new THREE.Vector3());
      const cutOffset = Number(params.get('cut') ?? 0) || 0;
      const cut = (ns ? centre.x : centre.z) + cutOffset;
      // Keep the far half: z >= cut (ew) or x >= cut (ns).
      const plane = ns
        ? new THREE.Plane(new THREE.Vector3(1, 0, 0), -cut)
        : new THREE.Plane(new THREE.Vector3(0, 0, 1), -cut);
      this.#renderer.localClippingEnabled = true;
      building.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const clip = (mat: THREE.Material): THREE.Material => {
          const clone = mat.clone();
          clone.side = THREE.DoubleSide;
          clone.clippingPlanes = [plane];
          return clone;
        };
        obj.material = Array.isArray(obj.material)
          ? obj.material.map(clip)
          : clip(obj.material);
      });
      const horizontal = ns ? size.z : size.x;
      const aspect = window.innerWidth / window.innerHeight;
      const half = Math.max(size.y / 2, horizontal / (2 * aspect)) * 1.07;
      this.#camera = new THREE.OrthographicCamera(
        -half * aspect, half * aspect, half, -half, 1, 2000,
      );
      this.#scene.background = new THREE.Color(0xffffff);
      this.#scene.fog = null;
      disc.visible = false;
      this.#hud.style.display = 'none';
      this.#minimap.style.display = 'none';
      this.#touch.element.style.display = 'none';
      // 10 m grid + outline in the cut plane, nudged toward the
      // camera so it sits over the clipped geometry.
      const hMin = ns ? bbox.min.z : bbox.min.x;
      const hMax = ns ? bbox.max.z : bbox.max.x;
      const gridPts: number[] = [];
      const at = (h: number, y: number): [number, number, number] =>
        ns ? [cut - 0.08, y, h] : [h, y, cut - 0.08];
      for (let h = Math.ceil(hMin / 10) * 10; h <= hMax; h += 10) {
        gridPts.push(...at(h, bbox.min.y), ...at(h, bbox.max.y));
      }
      for (let y = Math.ceil(bbox.min.y / 10) * 10; y <= bbox.max.y; y += 10) {
        gridPts.push(...at(hMin, y), ...at(hMax, y));
      }
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute(
        'position', new THREE.Float32BufferAttribute(gridPts, 3),
      );
      const grid = new THREE.LineSegments(
        gridGeo,
        new THREE.LineBasicMaterial({
          color: 0x8fb0c9, transparent: true, opacity: 0.55,
        }),
      );
      grid.name = `${id}-section-grid-10m`;
      this.#scene.add(grid);
      const outlinePts = [
        at(hMin, bbox.min.y), at(hMax, bbox.min.y),
        at(hMax, bbox.max.y), at(hMin, bbox.max.y),
      ];
      const outlineGeo = new THREE.BufferGeometry().setFromPoints(
        outlinePts.map((p) => new THREE.Vector3(...p)),
      );
      const outline = new THREE.LineLoop(
        outlineGeo, new THREE.LineBasicMaterial({ color: 0x33424f }),
      );
      outline.name = `${id}-section-cut-outline`;
      this.#scene.add(outline);
      const ground = new THREE.Mesh(
        new THREE.BoxGeometry(ns ? 0.15 : horizontal, 0.18, ns ? horizontal : 0.15),
        new THREE.MeshBasicMaterial({ color: 0x33424f }),
      );
      ground.name = `${id}-section-ground-line`;
      ground.position.set(
        ns ? cut - 0.08 : centre.x, 0, ns ? centre.z : cut - 0.08,
      );
      this.#scene.add(ground);
      const dist = 600;
      if (ns) {
        this.#player.x = cut - dist;
        this.#player.z = centre.z;
        this.#player.heading = Math.PI / 2; // look grid-east
      } else {
        this.#player.x = centre.x;
        this.#player.z = cut - dist;
        this.#player.heading = Math.PI; // look grid-south, east left
      }
      this.#player.y = centre.y - this.#player.eyeHeight;
      this.#player.pitch = 0;
    }
  }

  /** Keys 1-4: show/hide a building-type layer (visual only). */
  #toggleLayer(key: string): void {
    const layer = this.#layers.get(key);
    if (!layer) return;
    layer.group.visible = !layer.group.visible;
    this.#hud.setLayerState(this.#layerState());
  }

  #layerState(): string {
    return [...this.#layers.values()]
      .map((layer) => `${layer.label}: ${layer.group.visible ? 'on' : 'off'}`)
      .join(' · ');
  }

  #start(): void {
    this.#started = true;
    this.#hud.showOverlay(false);
    if (this.#mode === 'walk' && matchMedia('(pointer: fine)').matches) {
      this.#renderer.domElement.requestPointerLock();
    }
  }

  /** F: toggle fly mode. Turning it off drops the player to the surface below. */
  #toggleFly(): void {
    const flying = this.#player.toggleFly();
    this.#hud.setMode(flying ? 'fly' : 'walk');
    this.#touch.setFlying(flying);
  }

  #toggleMode(): void {
    this.#mode = this.#mode === 'walk' ? 'overview' : 'walk';
    this.#overview.enabled = this.#mode === 'overview';
    this.#hud.setMode(
      this.#mode === 'overview'
        ? 'overview'
        : this.#player.flying
          ? 'fly'
          : 'walk',
    );
    this.#hud.showOverlay(false);
    this.#started = true;
    if (this.#mode === 'overview' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  #frame(): void {
    const dt = Math.min(this.#clock.getDelta(), 0.05);
    if (this.#mode === 'walk') {
      if (this.#started) {
        this.#player.update(dt, this.#isolated ? new CollisionWorld([]) : this.#collision, this.#touch.input());
      }
      this.#player.applyToCamera(this.#camera);
    } else {
      this.#overview.update(dt);
      this.#overview.applyToCamera(this.#camera);
    }

    this.#hudTimer -= dt;
    if (this.#hudTimer <= 0) {
      this.#hudTimer = 0.12;
      this.#hud.setLocation(locationLabel(this.#player.x, this.#player.z));
      const nearest = this.#namedCore
        .map(({ record, centroid }) => ({
          record,
          distance: Math.hypot(centroid.x - this.#player.x, centroid.z - this.#player.z),
        }))
        .filter(({ distance }) => distance < 85)
        .sort((a, b) => a.distance - b.distance)[0];
      this.#hud.setNearest(
        nearest
          ? `Near ${nearest.record.name} · ${nearest.record.address}` +
              (nearest.record.tenants.length > 0
                ? ` · ${nearest.record.tenants[0]}`
                : '')
          : '',
      );
      this.#minimap.draw(this.#player.x, this.#player.z, this.#player.heading);
      if (this.#hud.debugVisible) {
        const p = this.#player;
        const surface = this.#collision.surfaceHeightAt(p.x, p.z);
        const headingDeg =
          (((p.heading * 180) / Math.PI) % 360 + 360) % 360;
        const pitchDeg = (p.pitch * 180) / Math.PI;
        const state =
          this.#mode === 'overview'
            ? 'overview'
            : p.flying
              ? 'fly'
              : p.y > surface + 0.01
                ? 'falling'
                : 'walk';
        this.#hud.setDebug(
          [
            `Brave Square debug`,
            `pos x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} z=${p.z.toFixed(2)} (feet, metres; origin 7th Ave & W 42nd St, +x grid-east, +z grid-south)`,
            `eye y=${(p.y + p.eyeHeight).toFixed(2)}  surface below=${surface.toFixed(2)}  height above surface=${(p.y - surface).toFixed(2)}`,
            `heading=${headingDeg.toFixed(1)}° (0=grid-north, clockwise)  pitch=${pitchDeg.toFixed(1)}°`,
            `mode=${state}  vy=${p.verticalVelocity.toFixed(2)} m/s  fps=${dt > 0 ? Math.round(1 / dt) : 0}`,
            `location=${locationLabel(p.x, p.z)}`,
            nearest
              ? `nearest=${nearest.record.name} · ${nearest.record.address} · BIN ${nearest.record.bin} · ${nearest.distance.toFixed(1)} m to centroid`
              : `nearest=(none within 85 m)`,
          ].join('\n'),
        );
      }
    }

    this.#renderer.render(this.#scene, this.#camera);
  }
}
