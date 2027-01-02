// Comprime e instala edificios: node tools/edificios/instalar.mjs <carpeta>. Las fichas (nombre, nota) van en FICHA.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { dedup, quantize, reorder, weld } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer';
import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { createHash } from 'node:crypto';
const CERCO = { category: 'ranch', layer: 'rancho', folder: 'Cercas, bardas y accesos' };
const FICHA = {
  'cerco-mecate-2m': ['Bolardos con mecate · 2 m', 'Une tramos haciendo coincidir los bolardos', CERCO], 'cerco-mecate-curvo': ['Bolardos con mecate · curva', 'Cuarto de vuelta, tres bolardos', CERCO], 'bolardo-madera': ['Bolardo de madera', 'Suelto · 1 m de alto', CERCO],
  'acceso-principal': ['Acceso principal de piedra', '8.4 × 6 m · claro de 5.1 × 4.4 m, cúpula de piedra y rejas verdes', { folder: 'Accesos' }], 'puerta-jardin-lavandas': ['Puerta del jardín de lavandas', 'Puerta suelta entreabierta con la frase de Marco Aurelio', CERCO], 'letrero-zona-abejas': ['Letrero · Zona de abejas', 'Tabla pintada sobre estaca · 1 m', CERCO], 'puesto-plantas': ['Puesto de plantas', '2.75 × 1.95 m · abierto por dos lados, con mercancía y banca'],
  'caseta-churros': ['Caseta de churros', '3.6 × 1.8 m · abierta, con barra lateral y cazo'], 'caseta-artesanias': ['Caseta de artesanías', '2 × 1.8 m · modelo para repetir en fila'], 'punto-matcha': ['Punto Matcha', '3 × 2.5 m de cabina, 6.9 m con pérgolas'], 'portal-vid': ['Portal con vid', 'Acceso de 4.4 m de claro · seis postes rollizos y malla con vid'],
  'cafe-petra': ['Café Petra', '7.8 × 9.9 m más rampa · elevado, semiabierto, con jardinera-barra y barra de café'],
  'reposteria': ['Repostería', '4.5 × 4 m · cocina de postres forrada de lámina, con enramada y carreta en la azotea'], 'banos-mural': ['Baños con mural', '3.8 × 7 m · dos aguas, entradas a ambos lados y mural en una cara'],
  'carreta-con-capota': ['Carreta con capota', 'La de la azotea de la repostería · 2.2 m de alto', { category: 'decorations', layer: 'decoracion', folder: 'Carretas' }],
  'arco-ojos-de-buho': ['Arco Ojos de búho', '6.9 m · piedra por piedra, con techito de teja, macetones, troncos y letreros'], 'poste-letreros-rancho': ['Poste de letreros del rancho', 'Siete letreros pintados · 3 m'],
  'recepcion-cabanas': ['Recepción de cabañas', '11.5 × 6.2 m · dos cabañas sobre cisterna, bodega de lámina, dos escaleras y torre de tinaco'],
  'cabanas-cisterna': ['Cabañas sobre la cisterna', '21 × 8 m · cinco accesos, galería, dos escaleras dobles y cisterna abajo'],
  'conjunto-spa': ['Spa · conjunto de dos cuartos', 'Con andador, jardinera, macetas y letrero'], 'cuarto-cascaron-recepcion': ['Cuarto de cascarón · Recepción spa', '3.8 × 6.6 m · bóveda con punta trasera'],
  'cuarto-cascaron': ['Cuarto de cascarón', '3.8 × 6.6 m · bóveda con punta trasera'], 'letrero-servicios-spa': ['Letrero colgante de servicios', 'Herrería con siete tablillas'],
};
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const dir = process.argv[2], root = new URL('../../', import.meta.url).pathname, medidas = JSON.parse(await readFile(dir + '/ficha.json')), out = root + 'world/medialuna/procedural/edificios/'; await mkdir(out, { recursive: true });
const c = root + 'world/medialuna/catalog-rancho.json'; let s = await readFile(c, 'utf8');
for (const [id, m] of Object.entries(medidas)) {
  if (!FICHA[id]) continue; const doc = await io.read(`${dir}/${id}.glb`);
  // POSITION y TEXCOORD_1 sin cuantizar: el viento de las plantas mide la altura desde el origen de su nodo.
  await doc.transform(weld(), dedup({ propertyTypes: ['Accessor', 'Material', 'Texture'] }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeNormal: 10, quantizeTexcoord: 12, pattern: /^(NORMAL|TEXCOORD_0|COLOR_0)$/ }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const b = await io.writeBinary(doc); await writeFile(out + id + '.glb', b);
  const e = { name: FICHA[id][0], category: 'buildings', layer: 'edificios', folder: 'Edificios del rancho', heightM: m.heightM, file: `procedural/edificios/${id}.glb`, variants: [{ node: 'variant-0' }], note: FICHA[id][1], ...FICHA[id][2], bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') };
  s = s.replace(new RegExp(`\\n {4}"${id}": \\{[^\\n]*`), '').replace('"procedural": {', `"procedural": {\n    ${JSON.stringify(id)}: ${JSON.stringify(e)},`); console.log(id, (b.length / 1e6).toFixed(2), 'MB', e.sha256.slice(0, 12));
}
JSON.parse(s); await writeFile(c, s);
