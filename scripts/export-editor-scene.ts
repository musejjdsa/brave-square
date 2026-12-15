/**
 * Export a flat Three.js scene JSON for https://threejs.org/editor/
 * (File > Import). Runs as part of `npm run build`, writing
 * public/brave-square-scene.json, which Vite copies to dist/ so the
 * live site serves it next to the demo. Buildings, ground and street
 * network only — no procedural backdrop, player, or HUD.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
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
const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a9078, 1.1);
hemisphere.name = 'hemisphere-light';
scene.add(hemisphere);
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.name = 'sun';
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

// Per-building JSON files mirroring the source directories:
// public/buildings/<zone>/<id>.json, each a single-object scene the
// editor can import, plus an index of every building file.
const { ExtrudedBuilding } = await import('../src/city/ExtrudedBuilding.ts');
const buildingsRoot = join(root, 'public', 'buildings');
await rm(buildingsRoot, { recursive: true, force: true });
const index: { id: string; name: string; zone: string; file: string }[] = [];
for (const record of [...CORE_BUILDINGS, ...OUTSIDE_BUILDINGS, ...GAP_FILLER_BUILDINGS]) {
  const holder = new THREE.Scene();
  holder.name = record.name ?? record.id;
  new ExtrudedBuilding(record, { edges: true }).addTo(holder);
  holder.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
      const flat = new THREE.BufferGeometry();
      flat.setAttribute('position', object.geometry.getAttribute('position'));
      const normal = object.geometry.getAttribute('normal');
      if (normal) flat.setAttribute('normal', normal);
      if (object.geometry.index) flat.setIndex(object.geometry.index);
      object.geometry = flat;
    }
  });
  const file = `${record.zone}/${record.id}.json`;
  const path = join(buildingsRoot, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(holder.toJSON()));
  index.push({ id: record.id, name: record.name ?? record.id, zone: record.zone, file });
}
await writeFile(join(buildingsRoot, 'index.json'), JSON.stringify(index, null, 2));
console.log(`Wrote ${index.length} per-building JSON files under ${buildingsRoot}`);
const out = join(root, 'public', 'brave-square-scene.json');
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(scene.toJSON()));
console.log(`Wrote ${out}`);

// GLB twin for Blender/PlayCanvas/Babylon (mesh editing with
// vertex/edge snapping). Building edge LineSegments are dropped:
// glTF has no line primitive in the exporter.
// GLTFExporter binary mode uses FileReader (browser-only); polyfill
// the one method it calls.
globalThis.FileReader ??= class {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
} as typeof FileReader;
const glbScene = scene.clone(true);
const lines: THREE.Object3D[] = [];
glbScene.traverse((object) => {
  if (object instanceof THREE.LineSegments) lines.push(object);
});
for (const line of lines) line.removeFromParent();
const glb = (await new GLTFExporter().parseAsync(glbScene, {
  binary: true,
})) as ArrayBuffer;
const glbOut = join(root, 'public', 'brave-square-scene.glb');
await writeFile(glbOut, Buffer.from(glb));
console.log(`Wrote ${glbOut}`);
