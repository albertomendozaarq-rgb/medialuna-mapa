#!/usr/bin/env node
// Media Luna World Data · exportador desde el mapa actual (Three.js)
// ------------------------------------------------------------------------
// Uso:  node tools/world/export-world.mjs <carpeta-respaldo> [--out world/medialuna] [--variants 6]
//   <carpeta-respaldo>: la rama respaldos/datos-servidor clonada (o la
//   descarga del artefacto): principal/project-state.json, modules.json,
//   modules/*.glb
//
// Produce el formato definido en world/SPEC.md. Pasos:
//  1. Objetos, cámara, ambiente, storytelling  ← avance del servidor (v2–v5)
//  2. Topografía                               ← inegi-data.js (INEGI)
//  3. Máscaras de suelo                        ← avance (base64 o v5 binario)
//  4. Catálogo procedural horneado a GLB       ← los MISMOS generadores del
//     mapa ejecutados en un navegador sin pantalla (tools/world/bake.html)
//  5. Modelos GLB publicados                   ← referencias + SHA-256 + normalización
//  6. world.json con conteos y sumas SHA-256 de todo
import { readFile, writeFile, mkdir, readdir, stat, copyFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join, resolve, dirname, relative } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { quantize, meshopt, prune, dedup } from '@gltf-transform/functions';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const SNAP = resolve(args[0] || '');
const OUT = resolve(ROOT, opt('--out', 'world/medialuna'));
const VARIANTS = Number(opt('--variants', 6));
const CHROME = opt('--chrome', process.env.CHROME || '/usr/bin/google-chrome');
const SERVER = 'https://mapamedialuna.albertovelasco.com.mx';

const sha = buf => createHash('sha256').update(buf).digest('hex');
const log = (...a) => console.log('·', ...a);
async function writeOut(rel, data) {
  const p = join(OUT, rel);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, typeof data === 'string' || Buffer.isBuffer(data) || data instanceof Uint8Array ? data : JSON.stringify(data, null, 1));
}

// ---------------------------------------------------------------- 1. avance
const state = JSON.parse(await readFile(join(SNAP, 'principal/project-state.json'), 'utf8'));
const modulesManifest = JSON.parse(await readFile(join(SNAP, 'principal/modules.json'), 'utf8')).modules || [];
log(`avance v${state.version} · ${state.objects.length} objetos · actualizado ${state.updatedAt}`);
await rm(OUT, { recursive: true, force: true });

// --------------------------------------------------------- 4. catálogo (navegador)
// Se levanta un servidor PHP local sobre el repositorio para que bake.html
// importe los generadores tal cual los usa el mapa.
const port = 8700 + Math.floor(Math.random() * 200);
const php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', ROOT], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.setDefaultTimeout(600000);
page.on('pageerror', e => console.error('página:', e.message));
await page.goto(`http://127.0.0.1:${port}/tools/world/bake.html`);
await page.waitForFunction('globalThis.bakeReady === true', null, { timeout: 60000 });
const meta = await page.evaluate('catalogMeta()');
const soilTiles = await page.evaluate('bakeSoils()');

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const ioGlb = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const byType = new Map();
for (const o of state.objects) {
  if (!byType.has(o.type)) byType.set(o.type, []);
  byType.get(o.type).push(o);
}
const catalog = { procedural: {}, modules: {} };
const variantOf = new Map(); // id -> variant
for (const [type, list] of byType) {
  if (type.startsWith('mod:')) continue;
  const isPlant = !!meta.species[type];
  if (!isPlant && !meta.props[type]) { log(`tipo desconocido ${type}: se conserva sin geometría`); continue; }
  // Variantes: las semillas de los primeros N ejemplares (por id). Los props
  // no usan semilla: una sola variante.
  const sorted = [...list].sort((a, b) => a.id - b.id);
  const seeds = isPlant ? [...new Set(sorted.map(o => o.seed ?? 12))].slice(0, VARIANTS) : [0];
  for (const o of list) {
    const k = isPlant ? seeds.indexOf(o.seed ?? 12) : 0;
    variantOf.set(o.id, k >= 0 ? k : Math.abs((o.seed ?? 0) | 0) % seeds.length);
  }
  const t0 = Date.now();
  const res = await page.evaluate(([t, s]) => bakeType(t, s), [type, seeds]);
  // Compresión Meshopt (sin pérdida visible; PlayCanvas y Three la leen).
  const doc = await ioGlb.readBinary(new Uint8Array(Buffer.from(res.glb, 'base64')));
  await doc.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const glb = Buffer.from(await ioGlb.writeBinary(doc));
  await writeOut(`procedural/${type}.glb`, glb);
  const info = isPlant ? meta.species[type] : meta.props[type];
  catalog.procedural[type] = {
    kind: isPlant ? 'plant' : 'prop', name: info.name, note: info.note, category: info.category, heightM: info.height,
    generator: isPlant ? 'flora.js#createPlant(type, seed)' : 'props.js#createUtility(type)',
    variants: seeds.map((seed, n) => ({ node: `variant-${n}`, seed })),
    file: `procedural/${type}.glb`, bytes: glb.length, sha256: sha(glb),
    triangles: res.triangles, meshes: res.meshes, animated: res.animated,
  };
  log(`${type}: ${seeds.length} variante(s) · ${(glb.length / 1024).toFixed(0)} KB · ${res.triangles} tri · ${Date.now() - t0} ms`);
}
await browser.close();
php.kill();

// ------------------------------------------------------------ 5. modelos GLB
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
await MeshoptDecoder.ready;
const refs = new Map((state.catalogRefs || []).map(r => [r.id, r]));
for (const m of modulesManifest) refs.set(m.id, { ...refs.get(m.id), ...m });
for (const [type] of byType) if (type.startsWith('mod:') && !refs.has(type)) refs.set(type, { id: type });
for (const [id, ref] of refs) {
  const hash = id.slice(4), file = join(SNAP, `principal/modules/${hash}.glb`);
  let entry = { kind: 'module', name: ref.name || null, category: ref.category || null, heightM: ref.height ?? null, yawDeg: ref.yaw || 0, hidden: !!ref.hidden };
  try {
    const buf = await readFile(file);
    const doc = await io.readBinary(new Uint8Array(buf));
    // Normalización idéntica a modules.js#instance(): centro en X/Z, base en
    // Y=0, escala uniforme hasta la altura del catálogo, giro yaw.
    const { min, max } = boundsOf(doc);
    const size = max.map((v, i) => v - min[i]);
    entry = { ...entry, server: `${SERVER}/api/save.php?module=${encodeURIComponent(id)}`, backup: `respaldos/datos-servidor:principal/modules/${hash}.glb`,
      bytes: buf.length, sha256: sha(buf),
      normalization: { offset: [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2], scale: (ref.height ?? size[1]) / size[1], yawDeg: ref.yaw || 0, sourceSize: size } };
  } catch (e) {
    entry = { ...entry, missing: true, note: 'El servidor no tiene este GLB (404). Los ejemplares se conservan con su posición; falta volver a publicar el modelo.' };
  }
  catalog.modules[id] = entry;
}
function boundsOf(doc) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'); if (!pos) continue;
      const e = [];
      for (let i = 0; i < pos.getCount(); i++) {
        const v = pos.getElement(i, e);
        const w = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
        for (let k = 0; k < 3; k++) { if (w[k] < min[k]) min[k] = w[k]; if (w[k] > max[k]) max[k] = w[k]; }
      }
    }
  }
  void mul;
  return { min, max };
}

// ------------------------------------------------------------- 1b. objetos
const LAYER = cat => ({ vegetation: 'vegetacion', plants: 'vegetacion', people: 'personas', animals: 'fauna', life: 'personas', vehicles: 'vehiculos', buildings: 'edificios', ranch: 'rancho', water: 'agua', playground: 'juegos', lighting: 'iluminacion', decorations: 'decoracion', markers: 'senalizacion', services: 'servicios' }[cat] || cat || 'otros');
function quat([x, y, z]) { // Euler XYZ → cuaternión (convención Three.js)
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3].map(v => +v.toFixed(7));
}
const KNOWN = new Set(['id', 'type', 'seed', 'position', 'rotation', 'scale', 'title', 'label', 'light', 'annotation']);
const objects = state.objects.map(o => {
  const c = catalog.procedural[o.type] || catalog.modules[o.type];
  const category = c?.category || 'otros';
  const euler = o.rotation || [0, 0, 0];
  const s = Array.isArray(o.scale) ? o.scale : [o.scale ?? 1, o.scale ?? 1, o.scale ?? 1];
  const extra = Object.fromEntries(Object.entries(o).filter(([k]) => !KNOWN.has(k)));
  // Los modelos GLB también llevan semilla en el mapa actual: se conserva.
  if (!catalog.procedural[o.type] && o.seed !== undefined) extra.seed = o.seed;
  return {
    id: `obj-${String(o.id).padStart(6, '0')}`, legacyId: o.id, type: o.type, layer: LAYER(category), category,
    position: o.position, rotation: { euler, quaternion: quat(euler) }, scale: s,
    ...(catalog.procedural[o.type] ? { procedural: { seed: o.seed ?? null, variant: variantOf.get(o.id) ?? 0 } } : {}),
    title: o.title || '', label: o.label || '', annotation: o.annotation ?? null, light: o.light ?? null,
    ...(Object.keys(extra).length ? { extra } : {}),
  };
});
await writeOut('objects.json', objects);
await writeOut('catalog.json', catalog);
const layers = {};
for (const o of objects) { layers[o.layer] ??= { count: 0, categories: {} }; layers[o.layer].count++; layers[o.layer].categories[o.category] = (layers[o.layer].categories[o.category] || 0) + 1; }
await writeOut('layers.json', layers);
await writeOut('stories.json', objects.filter(o => o.title || o.label || o.annotation).map(o => ({ object: o.id, type: o.type, title: o.title, label: o.label, annotation: o.annotation })));
await writeOut('environment.json', { environment: state.environment ?? null, camera: { position: state.camera, target: state.target }, brush: { radius: state.radius, blend: state.blend } });
const emptyFC = name => ({ type: 'FeatureCollection', name, crs: { type: 'name', properties: { name: 'medialuna:local-meters (X este?, Z, ver heightmap.json)' } }, features: [] });
await writeOut('paths.geojson', JSON.stringify(emptyFC('senderos'), null, 1));
await writeOut('vegetation-areas.geojson', JSON.stringify(emptyFC('areas-vegetacion'), null, 1));
await writeOut('routes.geojson', JSON.stringify(emptyFC('rutas'), null, 1));

// ------------------------------------------------------------ 2. topografía
const { HEIGHT_GRID: G } = await import(join(ROOT, 'inegi-data.js'));
await writeOut('terrain/heightmap.json', {
  source: 'INEGI LiDAR (inegi-data.js del mapa), alturas en metros', NX: G.NX, NZ: G.NZ,
  bounds: { x0: G.x0, x1: G.x1, z0: G.z0, z1: G.z1 },
  layout: 'elev[iz * NX + ix]; ix: x0→x1, iz: z0→z1; interpolación bilineal',
  // Las alturas de los objetos (position[1]) están en el marco de la escena:
  // y_escena = elev - elevBase (elevBase = altura mínima del predio sobre el nivel del mar).
  elevBase: Math.min(...G.elev), yScene: 'elev - elevBase', elev: G.elev,
});

// ------------------------------------------------------------ 3. suelos
const RES = 1024;
const masks = {};
for (const k of ['a', 'b', 'c']) {
  let bytes;
  if (state.version === 5) {
    const spec = state.masks?.[k];
    bytes = spec ? (spec.encoding === 'gzip' ? gunzipSync(await readFile(join(SNAP, `principal/masks/${k}.mask`))) : await readFile(join(SNAP, `principal/masks/${k}.mask`))) : Buffer.alloc(RES * RES * 4);
  } else bytes = Buffer.from(state[k] || '', 'base64');
  if (bytes.length !== RES * RES * 4) throw Error(`máscara ${k}: tamaño ${bytes.length}`);
  masks[k] = bytes;
  // Copia binaria exacta (gzip) para los motores: un PNG con alfa puede
  // perder los canales RGB al decodificarse premultiplicado en el navegador.
  await writeOut(`terrain/masks/${k}.rgba.gz`, gzipSync(bytes, { level: 9 }));
  await writeOut(`terrain/masks/${k}.png`, await sharp(bytes, { raw: { width: RES, height: RES, channels: 4 } }).png().toBuffer());
}
const channels = ['a.r', 'a.g', 'a.b', 'a.a', 'b.r', 'b.g', 'b.b', 'b.a', 'c.r', 'c.g', 'c.b', 'c.a'];
for (const [i, b64] of soilTiles.entries()) await writeOut(`terrain/soils/${String(i).padStart(2, '0')}.jpg`, await sharp(Buffer.from(b64, 'base64')).jpeg({ quality: 86, mozjpeg: true }).toBuffer());
await writeOut('terrain/soils.json', {
  resolution: RES, uv: 'u = (x - x0) / (x1 - x0), v = (z - z0) / (z1 - z0); fila 0 = z0',
  blend: 'color = Σ peso_i · suelo_i / Σ peso_i (pesos 0–255 por canal)',
  soils: meta.soils.map((s, i) => ({ ...s, channel: channels[i], tile: `soils/${String(i).padStart(2, '0')}.jpg`, tileMeters: 1 / [0.017, 0.017, 0.0136, 0.0221, 0.017, 0.017, 0.00765, 0.0136, 0.0187, 0.0068, 0.01275, 0.017][i] })),
});
// Albedo horneado: mezcla ponderada de los colores medios de cada suelo.
const ALB = 2048, alb = Buffer.alloc(ALB * ALB * 3);
const mid = meta.soils.map(s => s.colorA.map((v, i) => (v + s.colorB[i]) / 2));
for (let y = 0; y < ALB; y++) for (let x = 0; x < ALB; x++) {
  const mx = Math.min(RES - 1, (x * RES / ALB) | 0), my = Math.min(RES - 1, (y * RES / ALB) | 0), p = (my * RES + mx) * 4;
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < 12; i++) {
    const m = masks['abc'[i >> 2]][p + (i & 3)];
    if (!m) continue;
    r += mid[i][0] * m; g += mid[i][1] * m; b += mid[i][2] * m; w += m;
  }
  if (!w) { [r, g, b] = mid[0]; w = 1; }
  const q = (y * ALB + x) * 3;
  alb[q] = r / w; alb[q + 1] = g / w; alb[q + 2] = b / w;
}
await writeOut('terrain/albedo.png', await sharp(alb, { raw: { width: ALB, height: ALB, channels: 3 } }).png({ compressionLevel: 9 }).toBuffer());

// ------------------------------------------------------------ 6. índice
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p)); else out.push(p);
  }
  return out;
}
const files = {};
for (const p of (await walk(OUT)).sort()) files[relative(OUT, p)] = { bytes: (await stat(p)).size, sha256: sha(await readFile(p)) };
const counts = {
  objects: objects.length, proceduralTypes: Object.keys(catalog.procedural).length, moduleTypes: Object.keys(catalog.modules).length,
  missingModules: Object.entries(catalog.modules).filter(([, m]) => m.missing).map(([id]) => [id, objects.filter(o => o.type === id).length]),
  stories: objects.filter(o => o.title || o.label || o.annotation).length, lights: objects.filter(o => o.light).length,
  byType: Object.fromEntries([...byType].map(([t, l]) => [t, l.length]).sort((a, b) => b[1] - a[1])),
};
await writeOut('world.json', {
  format: 'medialuna-world', formatVersion: '1.0.0', spec: 'world/SPEC.md', generatedAt: new Date().toISOString(),
  source: { app: 'Media Luna (Three.js r170)', stateVersion: state.version, stateUpdatedAt: state.updatedAt, nextId: state.nextId },
  units: 'm', axes: 'right-handed, Y-up', counts, files,
});
log(`listo: ${objects.length} objetos · ${Object.keys(files).length} archivos en ${relative(ROOT, OUT)}`);
