// TO.DO Landscape Engine · Fusión de mallas estáticas por ejemplar
// ------------------------------------------------------------------------
// Los elementos procedurales (plantas, cercas, vehículos, mobiliario) se
// construyen con decenas de piezas, cada una con su propia malla y su
// propio material. Con el mapa real (≈1 070 elementos) eso daba ≈23 000
// llamadas de dibujo y ≈26 000 geometrías: en teléfonos se agota la memoria
// y el navegador recarga la página.
//
// mergeStatic() une, dentro de cada ejemplar, las piezas que comparten un
// material equivalente en una sola malla, y reutiliza ese material entre
// todos los ejemplares. La forma, posición y color de cada pieza no cambian.
// No toca: hojas instanciadas, piezas animadas («motion»), luces, agua u
// otros materiales con shader propio.
import * as T from 'three';
import { mergeGeometries } from '../BufferGeometryUtils.js';

const materials = new Map();
const DEFAULT_COMPILE = T.Material.prototype.onBeforeCompile;

function materialKey(m) {
  if (!m || Array.isArray(m) || m.onBeforeCompile !== DEFAULT_COMPILE) return null;
  if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return null;
  if (m.transparent || m.userData.noMerge) return null;
  return [m.type, m.color?.getHexString(), m.roughness, m.metalness, m.map?.uuid, m.normalMap?.uuid, m.side,
    m.vertexColors, m.flatShading, m.emissive?.getHexString(), m.emissiveIntensity, m.alphaTest, m.wireframe].join('|');
}

function sharedMaterial(key, source) {
  let m = materials.get(key);
  if (!m) {
    m = source.clone();
    m.userData.shared = true; // disposePlant no lo libera: lo usan muchos ejemplares
    materials.set(key, m);
  }
  return m;
}

function insideMotion(o, root) {
  for (let p = o; p && p !== root; p = p.parent) if (p.name === 'motion') return true;
  return false;
}

export function mergeStatic(root) {
  let unsafe = false;
  root.traverse(o => { if (o.isLight || o.isPoints || o.isLine || o.isSprite || o.isSkinnedMesh) unsafe = true; });
  if (unsafe) return root;
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || insideMotion(o, root)) return;
    const key = materialKey(o.material), g = o.geometry;
    if (!key || !g.attributes.position || !g.attributes.normal || g.morphAttributes.position) return;
    const names = ['position', 'normal'];
    if (o.material.map || o.material.normalMap) names.push('uv');
    if (o.material.vertexColors) names.push('color');
    if (names.some(n => !g.attributes[n])) return;
    const bucketKey = `${key}#${g.index ? 1 : 0}#${names.join(',')}#${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    let b = buckets.get(bucketKey);
    if (!b) buckets.set(bucketKey, b = { key, names, material: o.material, meshes: [], cast: o.castShadow, receive: o.receiveShadow });
    b.meshes.push(o);
  });
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const parts = b.meshes.map(o => {
      const src = o.geometry, g = new T.BufferGeometry();
      for (const n of b.names) g.setAttribute(n, src.attributes[n].clone());
      if (src.index) g.setIndex(src.index.clone());
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new T.Mesh(merged, sharedMaterial(b.key, b.material));
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    root.add(mesh);
    for (const o of b.meshes) {
      o.removeFromParent();
      o.geometry.dispose();
      // El material original no se libera: nunca llegó a dibujarse y puede
      // ser uno compartido por el catálogo (corteza, madera…).

    }
  }
  // Grupos que quedaron vacíos tras la fusión.
  const empty = [];
  root.traverse(o => { if (o !== root && !o.isMesh && !o.children.length && o.type === 'Group') empty.push(o); });
  for (const o of empty) o.removeFromParent();
  return root;
}
