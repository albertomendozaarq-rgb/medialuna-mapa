import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile, mkdir } from 'node:fs/promises';
import { createProp } from '../../props.js';
import { equine } from '../../fauna.js';

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

function limb(body, name, origin, meshes) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(...origin);
  body.add(pivot);
  for (const mesh of meshes) pivot.attach(mesh);
}

function person(type) {
  const root = createProp(type), parts = [...root.children];
  limb(root, 'gait-x-positive', [-.12,.80,0], [parts[0], parts[2]]);
  limb(root, 'gait-x-negative', [.12,.80,0], [parts[1], parts[3]]);
  limb(root, 'gait-x-negative', [-.20,1.25,0], parts.slice(8, 11));
  limb(root, 'gait-x-positive', [.20,1.25,0], parts.slice(11, 14));
  return root;
}

function animal(type) {
  const root = equine(type);
  const body = type.startsWith('burr') ? root.children[0] : root;
  const parts = [...body.children];
  for (const [i, [x, z]] of [[-.60,-.22],[-.60,.22],[.57,-.22],[.57,.22]].entries()) {
    const phase = i === 0 || i === 3 ? 'positive' : 'negative';
    limb(body, `gait-z-${phase}`, [x,.94,z], parts.slice(3+i*4, 7+i*4));
  }
  root.rotation.y = -Math.PI / 2;
  return root;
}

await mkdir('pc/motion-models', { recursive: true });
const exporter = new GLTFExporter();
for (const type of ['persona', 'sombrero', 'caballo', 'yegua', 'burrita', 'burrito']) {
  const model = ['persona', 'sombrero'].includes(type) ? person(type) : animal(type);
  const scene = new THREE.Scene();
  scene.add(model);
  const glb = await exporter.parseAsync(scene, { binary: true });
  await writeFile(`pc/motion-models/${type}.glb`, Buffer.from(glb));
}
