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
  #camera: THREE.PerspectiveCamera;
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
  #namedCore = CORE_BUILDINGS.filter((r) => r.name).map((record) => ({
    record,
    centroid: footprintCentroid(record.footprint),
  }));

  constructor(container: HTMLElement) {
    this.#renderer = new THREE.WebGLRenderer({ antialias: true });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.#renderer.setSize(window.innerWidth, window.innerHeight);
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.toneMappingExposure = 1.05;
    container.append(this.#renderer.domElement, this.#hud, this.#minimap, this.#touch.element);

    this.#scene.background = new THREE.Color(0xa8c6d8);
    this.#scene.fog = new THREE.Fog(0xa8c6d8, 420, 2600);
    this.#camera = new THREE.PerspectiveCamera(
      68,
      window.innerWidth / window.innerHeight,
      0.1,
      6500,
    );

    const hemisphere = new THREE.HemisphereLight(0xdfeaf2, 0x8a8f84, 1.15);
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.9);
    sun.position.set(-420, 640, 260);
    this.#scene.add(hemisphere, sun);

    new Ground().addTo(this.#scene);
    new StreetNetwork().addTo(this.#scene);
    new BuildingLayer('core-buildings', CORE_BUILDINGS, true).addTo(this.#scene);
    new BuildingLayer('outside-buildings', OUTSIDE_BUILDINGS, false).addTo(this.#scene);
    new BuildingLayer('gap-filler-buildings', GAP_FILLER_BUILDINGS, true).addTo(
      this.#scene,
    );
    new ProceduralCity().addTo(this.#scene);

    this.#collision = new CollisionWorld(ALL_BUILDINGS);
    this.#player = new FirstPersonController(this.#renderer.domElement);
    this.#overview = new OverviewController(this.#renderer.domElement);
    this.#touch.onLook = (dx, dy) => {
      if (this.#mode === 'walk') this.#player.look(dx, dy);
    };

    this.#hud.addEventListener('brave-start', () => this.#start());
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.#renderer.domElement;
      if (!locked && this.#started && this.#mode === 'walk') {
        this.#hud.showOverlay(true);
      }
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyV' || event.code === 'Tab') {
        event.preventDefault();
        this.#toggleMode();
      } else if (event.code === 'KeyM') {
        this.#minimap.toggle();
      } else if (event.code === 'KeyR') {
        this.#player.reset();
      }
    });
    window.addEventListener('resize', () => {
      this.#camera.aspect = window.innerWidth / window.innerHeight;
      this.#camera.updateProjectionMatrix();
      this.#renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.#player.applyToCamera(this.#camera);
    this.#renderer.setAnimationLoop(() => this.#frame());
  }

  #start(): void {
    this.#started = true;
    this.#hud.showOverlay(false);
    if (this.#mode === 'walk' && matchMedia('(pointer: fine)').matches) {
      this.#renderer.domElement.requestPointerLock();
    }
  }

  #toggleMode(): void {
    this.#mode = this.#mode === 'walk' ? 'overview' : 'walk';
    this.#overview.enabled = this.#mode === 'overview';
    this.#hud.setMode(this.#mode);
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
        this.#player.update(dt, this.#collision, this.#touch.input());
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
    }

    this.#renderer.render(this.#scene, this.#camera);
  }
}
