// Comprime e instala: node tools/gente/instalar.mjs <carpeta de generar.py>. Conserva huesos, nodos y clip.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { dedup, quantize, reorder, resample, weld } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { createHash } from 'node:crypto';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const dir = process.argv[2], root = new URL('../../', import.meta.url).pathname, ficha = JSON.parse(await readFile(dir + '/ficha.json')), out = root + 'world/medialuna/procedural/gente/';
await mkdir(out, { recursive: true }); const entradas = {}; let total = 0;
const notas = { 'mesa-madera-rectangular': '1.90 × 0.90 m · patas torneadas', 'mesa-madera-redonda': '1.05 m · pie central', 'mesa-picnic': 'Con bancas unidas · 1.85 m', 'silla-madera': 'Asiento tejido de tule', 'silla-madera-brazos': 'Asiento tejido de tule', 'mecedora-madera': 'Asiento tejido de tule', 'banca-madera': '1.50 m', 'banca-parque': '1.50 m', 'silla-jardin': 'Reclinada, para contemplar' };
for (const [id, f] of Object.entries(ficha)) {
  const doc = await io.read(`${dir}/${id}.glb`);
  await doc.transform(weld(), dedup({ propertyTypes: ['Accessor', 'Material'] }), resample({ tolerance: 2e-4 }), reorder({ encoder: MeshoptEncoder }), // Las posiciones con huesos se quedan en decimales: cuantizarlas altera esqueletos compartidos.
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, ...(f.personas && { pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0|JOINTS_0|COLOR_0)$/ }) }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const b = await io.writeBinary(doc); await writeFile(out + id + '.glb', b); total += b.length; const gente = f.personas > 0;
  entradas[id] = { name: f.name, category: gente ? 'people' : 'decorations', layer: gente ? 'personas' : 'decoraciones', folder: !gente ? 'Mobiliario del rancho' : f.personas > 1 || id.startsWith('grupo') ? 'Grupos y mesas con gente' : 'Personas sentadas', heightM: f.heightM, file: `procedural/gente/${id}.glb`, variants: [{ node: 'variant-0' }], ...(gente && { animated: true, seated: true }), note: notas[id] || (gente ? 'Sentada a 45 cm: coincide con sillas y bancas de la galería' : ''), bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') };
  if (id.startsWith('grupo')) entradas[id].note = `${f.personas} ${f.personas > 1 ? 'personas' : 'persona'} con su mobiliario`;
}
const c = root + 'world/medialuna/catalog-rancho.json'; let s = await readFile(c, 'utf8');
s = s.replace(/\n {4}"[\w-]+": \{[^\n]*"file":\s*"procedural\/gente\/[^\n]*/g, '').replace('"procedural": {', '"procedural": {' + Object.entries(entradas).map(([k, v]) => `\n    ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join(''));
JSON.parse(s); await writeFile(c, s); console.log(Object.keys(entradas).length, 'entradas', (total / 1e6).toFixed(1), 'MB');
