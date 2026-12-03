#!/usr/bin/env node
// TO.DO Landscape Engine · Pipeline de optimización de GLB (SketchUp → web)
// ------------------------------------------------------------------------
// Uso:
//   npm run glb:inspect  -- modelo.glb
//   npm run glb:optimize -- modelo.glb [--out carpeta] [--join] [--max-texture 2048]
//                         [--no-palette] [--lock-border] [--tolerance-mm 5]
//
// El archivo original NUNCA se modifica: es el archivo maestro. Se generan
// tres niveles de detalle y un informe comparativo:
//   <nombre>.lod0.glb  sin simplificar (limpieza + compresión)
//   <nombre>.lod1.glb  simplificado ~50 % de triángulos (error ≤ 1 mm/m)
//   <nombre>.lod2.glb  simplificado ~15 % (para vistas lejanas)
//   <nombre>.informe.json
//
// Garantía dimensional: al terminar se comparan las cajas envolventes del
// original y de cada nivel. Si alguna medida cambia más que la tolerancia
// (5 mm por defecto) el proceso falla y no se entrega ese nivel.
//
// Compatibilidad verificada con el mapa (Three.js r170):
//   Meshopt (EXT_meshopt_compression) ✔ — decodificador incluido en el sitio
//   Cuantización (KHR_mesh_quantization) ✔ — nativo en GLTFLoader
//   WebP (EXT_texture_webp) ✔ — nativo en GLTFLoader
//   Instancias (EXT_mesh_gpu_instancing) ✔ — nativo en GLTFLoader
//   Draco / KTX2-Basis: los soporta Three.js, pero el mapa aún no publica
//   sus decodificadores (WASM). Ver docs/engine-2/04-glb-pipeline.md.
import { NodeIO, MathUtils } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup, prune, weld, instance, flatten, join, simplify, quantize, palette,
  meshopt, textureCompress, resample, inspect,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { basename, dirname, join as joinPath, resolve } from 'node:path';
import { mkdir, stat, writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const input = args.find(a => a.endsWith('.glb'));
if (!input) {
  console.error('Indica un archivo .glb'); process.exit(2);
}
const TOL = Number(opt('--tolerance-mm', 5)) / 1000;
const MAX_TEX = Number(opt('--max-texture', 2048));
const LODS = [
  { id: 'lod0', ratio: 1 },
  { id: 'lod1', ratio: 0.5, error: 0.001 },
  { id: 'lod2', ratio: 0.15, error: 0.01 },
];

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': (await import('meshoptimizer')).MeshoptDecoder,
});


// Caja envolvente en coordenadas de mundo. Considera transformaciones de
// nodo, cuantización (accesores normalizados) e instancias de GPU
// (EXT_mesh_gpu_instancing), que getBounds() no contempla.
function applyMat(m, v) {
  return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
}
function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function worldBounds(doc) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const world = node.getWorldMatrix();
    let mats = [world];
    const inst = node.getExtension('EXT_mesh_gpu_instancing');
    if (inst) {
      const t = inst.getAttribute('TRANSLATION'), r = inst.getAttribute('ROTATION'), sc = inst.getAttribute('SCALE');
      const n = (t || r || sc).getCount();
      mats = [];
      for (let i = 0; i < n; i++) {
        const local = MathUtils.compose(t ? t.getElement(i, []) : [0, 0, 0], r ? r.getElement(i, []) : [0, 0, 0, 1], sc ? sc.getElement(i, []) : [1, 1, 1], new Array(16));
        mats.push(mul(world, local));
      }
    }
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      // Exacto: cada vértice (getElement ya decodifica la cuantización).
      const e = [], n = pos.getCount();
      for (const m of mats) for (let i = 0; i < n; i++) {
        const v = applyMat(m, pos.getElement(i, e));
        for (let k = 0; k < 3; k++) { if (v[k] < min[k]) min[k] = v[k]; if (v[k] > max[k]) max[k] = v[k]; }
      }
    }
  }
  return { min, max };
}

function stats(doc) {
  const root = doc.getRoot();
  let tris = 0, prims = 0, verts = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    prims++;
    const idx = p.getIndices(), pos = p.getAttribute('POSITION');
    verts += pos?.getCount() || 0;
    if (p.getMode() === 4) tris += (idx ? idx.getCount() : pos?.getCount() || 0) / 3;
  }
  // Instancias: una malla referida por N nodos se dibuja N veces.
  let drawn = 0;
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const inst = node.getExtension('EXT_mesh_gpu_instancing');
    const n = inst ? (inst.listAttributes()[0]?.getCount() || 1) : 1;
    for (const p of mesh.listPrimitives()) drawn += (p.getIndices()?.getCount() || p.getAttribute('POSITION')?.getCount() || 0) / 3 * n;
  }
  const b = worldBounds(doc);
  const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(4));
  return {
    meshes: root.listMeshes().length, primitives: prims, triangles: Math.round(tris), trianglesDrawn: Math.round(drawn),
    vertices: verts, materials: root.listMaterials().length, textures: root.listTextures().length,
    nodes: root.listNodes().length, sizeMeters: size, min: b.min.map(v => +v.toFixed(4)),
  };
}

const src = resolve(input);
const srcBytes = (await stat(src)).size;
const original = await io.read(src);
const before = stats(original);

if (flag('--inspect')) {
  const report = inspect(original);
  const text = JSON.stringify({ file: basename(src), bytes: srcBytes, ...before,
    texturesDetail: report.textures.properties.map(t => ({ name: t.name || t.uri, mime: t.mimeType, resolution: t.resolution, kb: Math.round(t.size / 1024) })) }, null, 1);
  await new Promise(done => process.stdout.write(text + '\n', done)); // vaciar antes de salir
  process.exit(0);
}

const outDir = resolve(opt('--out', joinPath(dirname(src), 'optimizado')));
await mkdir(outDir, { recursive: true });
const stem = basename(src).replace(/\.glb$/i, '');
const results = [];

for (const lod of LODS) {
  const doc = await io.read(src); // cada nivel parte del maestro
  await doc.transform(
    dedup(),              // geometría, materiales y texturas duplicados
    instance({ min: 3 }), // mallas repetidas → instancias de GPU
    flatten(),
    ...(flag('--no-palette') ? [] : [palette({ min: 5 })]), // materiales de color liso → una textura paleta
    ...(flag('--join') ? [join({ keepNamed: false })] : []), // une mallas del mismo material
    weld(),               // vértices repetidos
    resample(),
    prune(),
  );
  if (lod.ratio < 1)
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: lod.ratio, error: lod.error, lockBorder: flag('--lock-border') }), prune());
  if (doc.getRoot().listTextures().length)
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [MAX_TEX, MAX_TEX], quality: 88 }));
  await doc.transform(quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const s = stats(doc);
  const drift = s.sizeMeters.map((v, i) => Math.abs(v - before.sizeMeters[i]));
  const origin = s.min.map((v, i) => Math.abs(v - before.min[i]));
  const ok = Math.max(...drift, ...origin) <= TOL;
  const file = joinPath(outDir, `${stem}.${lod.id}.glb`);
  if (ok) await io.write(file, doc);
  const bytes = ok ? (await stat(file)).size : null;
  results.push({ lod: lod.id, file: ok ? basename(file) : null, bytes, reduction: ok ? +(1 - bytes / srcBytes).toFixed(4) : null,
    dimensionalCheck: ok ? 'ok' : 'RECHAZADO', maxDriftMm: +(Math.max(...drift, ...origin) * 1000).toFixed(2), ...s });
  console.log(`${lod.id}: ${ok ? (bytes / 1048576).toFixed(2) + ' MB' : 'rechazado (cambio dimensional)'} · ${s.triangles} triángulos · ${s.primitives} primitivas · ${s.materials} materiales`);
}

const report = {
  generated: new Date().toISOString(), master: basename(src), masterBytes: srcBytes, master_stats: before,
  toleranceMm: TOL * 1000, maxTexture: MAX_TEX, join: flag('--join'), palette: !flag('--no-palette'), levels: results,
  note: 'El archivo maestro no se modifica. Revisa los niveles en tools/glb/preview.html antes de sustituir el modelo del mapa.',
};
await writeFile(joinPath(outDir, `${stem}.informe.json`), JSON.stringify(report, null, 1));
console.log(`Maestro: ${(srcBytes / 1048576).toFixed(2)} MB · ${before.triangles} triángulos → informe en ${outDir}`);
if (results.some(r => r.dimensionalCheck !== 'ok')) process.exitCode = 1;
