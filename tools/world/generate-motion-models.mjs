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
  pivot.name = `${name}-${body.children.length}`;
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

function vehicle(type) {
  const root = createProp(type);
  const tires = root.children.filter(mesh =>
    mesh.geometry?.type === 'CylinderGeometry' &&
    mesh.geometry.parameters.radiusTop >= .3 &&
    Math.abs(mesh.rotation.x - Math.PI / 2) < .001);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc5c0ad, roughness: .55, metalness: .4 });
  for (const tire of tires) {
    const { radiusTop: radius, height: width } = tire.geometry.parameters;
    const center = tire.position.clone();
    const parts = root.children.filter(mesh => mesh.position.distanceTo(center) < .001);
    const face = center.z + Math.sign(center.z) * (width / 2 + .017);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2 * Math.PI / 5;
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(.028,.028,.026), metal);
      bolt.position.set(center.x + Math.cos(angle)*radius*.35, center.y + Math.sin(angle)*radius*.35, face);
      root.add(bolt);
      parts.push(bolt);
    }
    limb(root, `wheel-nz-${radius}`, center.toArray(), parts);
  }
  if (tires.length !== 4) throw new Error(`${type}: se esperaban cuatro ruedas, hay ${tires.length}`);
  return root;
}

await mkdir('pc/motion-models', { recursive: true });
const exporter = new GLTFExporter();
const vehicles = ['suv', 'pickup', 'guayin', 'utv', 'tractor'];
for (const type of ['persona', 'sombrero', 'caballo', 'yegua', 'burrita', 'burrito', ...vehicles]) {
  const model = vehicles.includes(type) ? vehicle(type) :
    ['persona', 'sombrero'].includes(type) ? person(type) : animal(type);
  const scene = new THREE.Scene();
  scene.add(model);
  const glb = await exporter.parseAsync(scene, { binary: true });
  await writeFile(`pc/motion-models/${type}.glb`, Buffer.from(glb));
}
