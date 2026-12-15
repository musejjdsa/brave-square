/**
 * Export a flat Three.js scene JSON for https://threejs.org/editor/
 * (File > Import). Runs as part of `npm run build`, writing
 * public/brave-square-scene.json, which Vite copies to dist/ so the
 * live site serves it next to the demo. Buildings, ground and street
 * network only — no procedural backdrop, player, or HUD.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { BuildingLayer } from '../src/city/BuildingLayer.ts';
import { Ground } from '../src/city/Ground.ts';
import { StreetNetwork } from '../src/city/StreetNetwork.ts';
import {
  CORE_BUILDINGS,
  GAP_FILLER_BUILDINGS,
  OUTSIDE_BUILDINGS,
} from '../src/buildings/registry.ts';

const scene = new THREE.Scene();
scene.name = 'Brave Square';
scene.background = new THREE.Color(0xbfd9e8);
new Ground().addTo(scene);
new StreetNetwork().addTo(scene);
new BuildingLayer('core-buildings', CORE_BUILDINGS, true).addTo(scene);
new BuildingLayer('outside-buildings', OUTSIDE_BUILDINGS, false).addTo(scene);
new BuildingLayer('gap-filler-buildings', GAP_FILLER_BUILDINGS, true).addTo(scene);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9078, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(300, 500, 200);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.3, 4500);
camera.name = 'Spawn camera (7th Ave & W 42nd)';
camera.position.set(-4, 1.7, 14);
scene.add(camera);

// Flatten ExtrudeGeometry/ShapeGeometry to plain BufferGeometry:
// ObjectLoader (the editor's importer) cannot revive those types.
scene.traverse((object) => {
  if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
    const flat = new THREE.BufferGeometry();
    flat.setAttribute('position', object.geometry.getAttribute('position'));
    const normal = object.geometry.getAttribute('normal');
    if (normal) flat.setAttribute('normal', normal);
    if (object.geometry.index) flat.setIndex(object.geometry.index);
    object.geometry = flat;
  }
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'brave-square-scene.json');
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(scene.toJSON()));
console.log(`Wrote ${out}`);
