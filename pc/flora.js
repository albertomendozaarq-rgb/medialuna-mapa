import * as pc from 'playcanvas';

// Flora de Media Luna: catálogo, acabado de materiales y viento en la tarjeta gráfica.
// Los modelos se generan con tools/flora; la tabla la escribe tools/flora/instalar.py.
// viento: [balanceo de la punta (fracción del alto), ramas (m), hojas (m)]
export const flora = {
  'eucalipto': { name: 'Eucalipto', folder: 'Árboles', heightM: 12.7, widthM: 7.06, variants: 3, viento: [0.045, 0.34, 0.055], note: '' },
  'dolar': { name: 'Eucalipto dólar', folder: 'Árboles', heightM: 5.2, widthM: 4.33, variants: 3, viento: [0.05, 0.16, 0.03], note: '' },
  'majagua': { name: 'Majagua', folder: 'Árboles', heightM: 6.6, widthM: 6.98, variants: 2, viento: [0.03, 0.16, 0.035], note: '' },
  'jacaranda': { name: 'Jacaranda', folder: 'Árboles', heightM: 8, widthM: 9.47, variants: 2, viento: [0.03, 0.19, 0.035], note: '' },
  'jacarandaJoven': { name: 'Jacaranda joven', folder: 'Árboles', heightM: 3.674, widthM: 3.56, variants: 3, viento: [0.05, 0.13, 0.03], note: '' },
  'flamboyan': { name: 'Flamboyán', folder: 'Árboles', heightM: 7.2, widthM: 12.01, variants: 2, viento: [0.022, 0.19, 0.035], note: '' },
  'pino': { name: 'Pino de Jeffrey', folder: 'Árboles', heightM: 10.5, widthM: 6.17, variants: 2, viento: [0.028, 0.15, 0.02], note: '' },
  'pino-pinonero': { name: 'Pino piñonero', folder: 'Nativas de Baja California', heightM: 5.2, widthM: 4.82, variants: 2, viento: [0.02, 0.07, 0.012], note: 'Planta de Baja California' },
  'encino': { name: 'Encino costero', folder: 'Nativas de Baja California', heightM: 7.4, widthM: 10.23, variants: 2, viento: [0.012, 0.1, 0.02], note: 'Planta de Baja California' },
  'encino-joven': { name: 'Encino joven', folder: 'Nativas de Baja California', heightM: 3.3, widthM: 3.08, variants: 2, viento: [0.03, 0.07, 0.014], note: 'Planta de Baja California' },
  'limonero': { name: 'Limonero', folder: 'Frutales', heightM: 3.2, widthM: 3.1, variants: 2, viento: [0.02, 0.07, 0.018], note: '' },
  'naranjo': { name: 'Naranjo', folder: 'Frutales', heightM: 3.6, widthM: 3.42, variants: 2, viento: [0.02, 0.07, 0.018], note: '' },
  'granado': { name: 'Granado', folder: 'Frutales', heightM: 3.0, widthM: 2.91, variants: 2, viento: [0.035, 0.09, 0.018], note: '' },
  'olivo': { name: 'Olivo', folder: 'Frutales', heightM: 4.6, widthM: 4.51, variants: 2, viento: [0.018, 0.09, 0.02], note: '' },
  'higuera': { name: 'Higuera', folder: 'Frutales', heightM: 4.0, widthM: 4.75, variants: 2, viento: [0.015, 0.09, 0.025], note: '' },
  'mezquite': { name: 'Mezquite', folder: 'Nativas de Baja California', heightM: 5.0, widthM: 7.82, variants: 2, viento: [0.025, 0.17, 0.035], note: 'Planta de Baja California' },
  'palo-verde': { name: 'Palo verde', folder: 'Nativas de Baja California', heightM: 4.6, widthM: 5.22, variants: 2, viento: [0.03, 0.15, 0.025], note: 'Planta de Baja California' },
  'sauce': { name: 'Sauce del arroyo', folder: 'Nativas de Baja California', heightM: 7.0, widthM: 8.1, variants: 2, viento: [0.04, 0.34, 0.05], note: 'Planta de Baja California' },
  'arbusto': { name: 'Arbusto común', folder: 'Arbustos', heightM: 1.45, widthM: 1.97, variants: 3, viento: [0.05, 0.05, 0.014], note: '' },
  'matorral-gris': { name: 'Chamizo gris', folder: 'Nativas de Baja California', heightM: 1.24, widthM: 1.89, variants: 3, viento: [0.05, 0.05, 0.014], note: 'Planta de Baja California' },
  'lavanda': { name: 'Lavanda', folder: 'Arbustos', heightM: 1.05, widthM: 1.74, variants: 3, viento: [0.09, 0.04, 0.022], note: '' },
  'romero': { name: 'Romero', folder: 'Arbustos', heightM: 1.05, widthM: 1.46, variants: 2, viento: [0.05, 0.03, 0.01], note: '' },
  'bugambilia': { name: 'Bugambilia', folder: 'Arbustos', heightM: 2.4, widthM: 3.64, variants: 2, viento: [0.04, 0.12, 0.02], note: '' },
  'toyon': { name: 'Toyón', folder: 'Nativas de Baja California', heightM: 2.8, widthM: 3.23, variants: 2, viento: [0.03, 0.07, 0.015], note: 'Planta de Baja California' },
  'lentisco': { name: 'Lentisco', folder: 'Nativas de Baja California', heightM: 2.2, widthM: 3.51, variants: 2, viento: [0.025, 0.06, 0.014], note: 'Planta de Baja California' },
  'manzanita': { name: 'Manzanita', folder: 'Nativas de Baja California', heightM: 1.9, widthM: 2.65, variants: 2, viento: [0.018, 0.05, 0.012], note: 'Planta de Baja California' },
  'salvia-blanca': { name: 'Salvia blanca', folder: 'Nativas de Baja California', heightM: 1.4, widthM: 2.29, variants: 2, viento: [0.08, 0.05, 0.018], note: 'Planta de Baja California' },
  'alforfon': { name: 'Flor de borrego', folder: 'Nativas de Baja California', heightM: 0.95, widthM: 1.88, variants: 2, viento: [0.07, 0.035, 0.016], note: 'Planta de Baja California' },
  'jojoba': { name: 'Jojoba', folder: 'Nativas de Baja California', heightM: 1.6, widthM: 2.32, variants: 2, viento: [0.03, 0.04, 0.011], note: 'Planta de Baja California' },
  'adelfa': { name: 'Adelfa', folder: 'Arbustos', heightM: 2.6, widthM: 3.14, variants: 2, viento: [0.045, 0.07, 0.02], note: '' },
  'washingtonia': { name: 'Palma washingtonia', folder: 'Palmas', heightM: 5.4, widthM: 4.34, variants: 3, viento: [0.012, 0.3, 0.03], note: '' },
  'washingtonia-alta': { name: 'Palma washingtonia alta', folder: 'Palmas', heightM: 12, widthM: 4.42, variants: 3, viento: [0.03, 0.32, 0.03], note: '' },
  'palma-azul': { name: 'Palma azul', folder: 'Nativas de Baja California', heightM: 4.6, widthM: 4.28, variants: 3, viento: [0.012, 0.3, 0.03], note: 'Planta de Baja California' },
  'palma-datilera': { name: 'Palma datilera', folder: 'Palmas', heightM: 7.5, widthM: 6.28, variants: 3, viento: [0.018, 0.38, 0.03], note: '' },
  'maguey': { name: 'Maguey', folder: 'Agaves y yucas', heightM: 2.16, widthM: 4.65, variants: 3, viento: [0.0, 0.05, 0], note: '' },
  'maguey-quiote': { name: 'Maguey con quiote', folder: 'Agaves y yucas', heightM: 7.5, widthM: 4.37, variants: 3, viento: [0.03, 0.1, 0.012], note: '' },
  'maguey-azul': { name: 'Maguey azul', folder: 'Agaves y yucas', heightM: 1.35, widthM: 2.94, variants: 3, viento: [0, 0.025, 0], note: '' },
  'agave-shaw': { name: 'Agave de Shaw', folder: 'Nativas de Baja California', heightM: 0.85, widthM: 1.83, variants: 3, viento: [0, 0.01, 0], note: 'Planta de Baja California' },
  'agave-atenuado': { name: 'Agave cuello de cisne', folder: 'Agaves y yucas', heightM: 1.1, widthM: 1.73, variants: 3, viento: [0.01, 0.03, 0], note: '' },
  'sabila': { name: 'Sábila', folder: 'Agaves y yucas', heightM: 0.72, widthM: 1.35, variants: 3, viento: [0, 0.012, 0], note: '' },
  'yuca-de-rancho': { name: 'Yuca de rancho', folder: 'Nativas de Baja California', heightM: 1.58, widthM: 2.31, variants: 3, viento: [0.02, 0.03, 0], note: 'Planta de Baja California' },
  'datilillo': { name: 'Datilillo', folder: 'Nativas de Baja California', heightM: 4.2, widthM: 3.64, variants: 3, viento: [0.02, 0.04, 0], note: 'Planta de Baja California' },
  'formio': { name: 'Formio', folder: 'Arbustos', heightM: 1.7, widthM: 2.96, variants: 3, viento: [0.06, 0.1, 0], note: '' },
  'zacate-seco': { name: 'Zacate seco', folder: 'Zacates', heightM: 0.986, widthM: 2.05, variants: 3, viento: [0.1, 0.07, 0.012], note: '' },
  'zacate-verde': { name: 'Zacate de venado', folder: 'Nativas de Baja California', heightM: 1.15, widthM: 2.58, variants: 3, viento: [0.1, 0.07, 0.012], note: 'Planta de Baja California' },
  'cola-de-zorra': { name: 'Zacate cola de zorra', folder: 'Zacates', heightM: 1.1, widthM: 2.43, variants: 3, viento: [0.1, 0.07, 0.012], note: '' },
  'cactus': { name: 'Cactus columnar', folder: 'Cactáceas', heightM: 3.4, widthM: 1.34, variants: 2, viento: [0.004, 0.0, 0], note: '' },
  'cardon': { name: 'Cardón', folder: 'Nativas de Baja California', heightM: 7.5, widthM: 2.69, variants: 2, viento: [0.004, 0.0, 0], note: 'Planta de Baja California' },
  'pitaya': { name: 'Pitaya agria', folder: 'Nativas de Baja California', heightM: 2.0, widthM: 0.74, variants: 2, viento: [0.004, 0.0, 0], note: 'Planta de Baja California' },
  'biznaga': { name: 'Biznaga', folder: 'Nativas de Baja California', heightM: 0.75, widthM: 0.66, variants: 2, viento: [0.004, 0.0, 0], note: 'Planta de Baja California' },
  'asiento-de-suegra': { name: 'Asiento de suegra', folder: 'Cactáceas', heightM: 0.62, widthM: 0.74, variants: 2, viento: [0.004, 0.0, 0], note: '' },
  'nopal': { name: 'Nopal', folder: 'Cactáceas', heightM: 2.3, widthM: 3.34, variants: 2, viento: [0.006, 0.012, 0], note: '' },
  'nopal-con-tunas': { name: 'Nopal con tunas', folder: 'Cactáceas', heightM: 1.28, widthM: 2.19, variants: 2, viento: [0.006, 0.012, 0], note: '' },
  'nopal-cultivo-adulto': { name: 'Nopal cultivo adulto', folder: 'Cactáceas', heightM: 1.23, widthM: 1.93, variants: 2, viento: [0.006, 0.012, 0], note: '' },
  'nopal-cultivo-joven': { name: 'Nopal cultivo joven', folder: 'Cactáceas', heightM: 0.84, widthM: 1.14, variants: 2, viento: [0.006, 0.012, 0], note: '' },
  'nopal-morado': { name: 'Nopal morado', folder: 'Nativas de Baja California', heightM: 1.1, widthM: 1.72, variants: 2, viento: [0.006, 0.012, 0], note: 'Planta de Baja California' },
  'cholla': { name: 'Cholla güera', folder: 'Nativas de Baja California', heightM: 1.5, widthM: 1.24, variants: 2, viento: [0.004, 0.006, 0], note: 'Planta de Baja California' },
  'ocotillo': { name: 'Ocotillo', folder: 'Nativas de Baja California', heightM: 4.0, widthM: 4.36, variants: 2, viento: [0.035, 0.1, 0.006], note: 'Planta de Baja California' },
  'cirio': { name: 'Cirio', folder: 'Nativas de Baja California', heightM: 8.0, widthM: 1.88, variants: 2, viento: [0.02, 0.03, 0.008], note: 'Planta de Baja California' },
};

// Modelos subidos que ahora se dibujan con una especie de la galería. El tamaño visible se
// conserva: alto = altura normalizada del modelo anterior.
const replaced = {
  'mod:1492d39644c48abd1ffa42bd': { type: 'washingtonia', height: 3 },
  'mod:b5e70eb5c9e5fcc532003dc5': { type: 'washingtonia-alta', height: 3 },
  'mod:62594018c6b01307f6b704c2': { type: 'lavanda', height: 3 },
  'mod:7411fe1274ff9e368183365b': { type: 'jacarandaJoven', height: 3.6740431 },
};

// La base nunca se mueve: el balanceo crece con el cuadrado de la altura sobre el suelo y las
// ramas y hojas sólo se mueven según su distancia al tronco (TEXCOORD_1).
const WIND = `
uniform vec4 uFloraWind;
uniform vec4 uFlora;
#ifdef FLORA_FLEX
attribute vec2 floraFlex;
#endif
void floraWind(inout vec4 p, mat4 m) {
	float scale = length(m[1].xyz), strength = uFloraWind.z, t = uFloraWind.w, tall = uFlora.y * scale;
	float h = clamp((p.y - m[3].y) / max(tall, .01), 0., 1.15);
	float phase = t * (1.25 + .5 / (1. + tall * .25)) - m[3].x * .085 + m[3].z * .029;
	float gust = .45 + .35 * sin(phase) + .20 * sin(phase * 1.71 + .6);
	float bend = uFlora.x * tall * strength * h * h * gust * 2.2;
	vec3 move = vec3(bend * uFloraWind.x, -bend * bend / max(2. * tall, .1), bend * uFloraWind.y + bend * .22 * sin(phase * .83 + 1.3));
	#ifdef FLORA_FLEX
	vec2 flex = floraFlex;
	#else
	vec2 flex = vec2(h * h, 0.);
	#endif
	float branch = uFlora.z * scale * strength * flex.x;
	vec3 q = p.xyz;
	move += branch * vec3(gust * .9 * uFloraWind.x + .45 * sin(t * 2.3 + q.x * .9 + q.z * .7), .38 * sin(t * 1.9 + q.x * 1.3 - q.z * .6), .45 * sin(t * 2.7 + q.z * 1.1 + q.y * .5));
	float leaf = uFlora.w * scale * sqrt(strength) * flex.y;
	move += leaf * vec3(sin(t * 7.3 + dot(q, vec3(5.1, 3.7, 6.3))), .7 * sin(t * 8.9 + dot(q, vec3(6.7, 5.9, 3.1))), cos(t * 6.7 + dot(q, vec3(4.3, 7.1, 5.3))));
	p.xyz += move * smoothstep(0., .12, h);
}
`;
const chunks = new WeakMap();
function windChunk(device) {
  if (!chunks.has(device)) {
    const source = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL).get('transformVS');
    const mark = 'vec4 posW = modelMatrix * vec4(localPos, 1.0);';
    if (!source.includes(mark)) console.warn('Viento: el motor cambió y las plantas quedan quietas.');
    chunks.set(device, WIND + source.replace(mark, `${mark}\n\tfloraWind(posW, modelMatrix);`));
  }
  return chunks.get(device);
}
export function swayMaterial(material, device, { sway, height, branch = 0, leaf = 0, flex = true }) {
  const list = material.getShaderChunks(pc.SHADERLANGUAGE_GLSL);
  list.set('transformVS', (flex ? '#define FLORA_FLEX\n' : '') + windChunk(device));
  material.shaderChunksVersion = pc.CHUNKAPI_2_8 || '2.8';
  if (flex) material.setAttribute('floraFlex', pc.SEMANTIC_TEXCOORD1);
  material.setParameter('uFlora', [sway, height, branch, leaf]);
  if (!device.scope.resolve('uFloraWind').value) setFloraWind(device, 0, 0);
}
export function setFloraWind(device, strength, time) {
  device.scope.resolve('uFloraWind').setValue([1, 0, strength, time]);
}

export const isFloraMaterial = material => / flora$/.test(material.name || '');
export function finishFlora(material, type, device) {
  const leaves = material.name.startsWith('Hojas');
  const [sway, branch, leaf] = flora[type]?.viento || [.02, .05, .01];
  for (const map of ['diffuseMap', 'normalMap']) if (material[map]) material[map].anisotropy = Math.min(8, device.maxAnisotropy || 1);
  material.useMetalness = true; material.metalness = 0; material.glossInvert = false;
  material.gloss = leaves ? .3 : .2; material.reflectivity = .12; material.specularityFactor = .16;
  material.diffuseVertexColor = true;
  // Las hojas son tarjetas de dos caras: la luz usa la forma de la copa, no el revés de la tarjeta.
  if (leaves) { material.cull = pc.CULLFACE_NONE; material.twoSidedLighting = false; }
  swayMaterial(material, device, { sway, height: flora[type]?.heightM || 3, branch, leaf });
  material.update();
}

export function upgradeFloraCatalog(catalog) {
  for (const [type, item] of Object.entries(flora)) {
    const entry = catalog.procedural[type] ??= { category: 'vegetation', layer: 'vegetacion' };
    Object.assign(entry, {
      name: item.name, folder: item.folder, heightM: item.heightM, widthM: item.widthM, category: 'vegetation', layer: entry.layer || 'vegetacion',
      file: `procedural/flora/${type}.glb`, thumbnail: `../world/medialuna/procedural/flora/${type}.webp`, note: item.note, flora: true, wind: true, hidden: false,
      variants: Array.from({ length: item.variants }, (_, n) => ({ node: `variant-${n}` })),
    });
    delete entry.sha256;
  }
  for (const id of Object.keys(replaced)) if (catalog.modules[id]) catalog.modules[id].hidden = true;
}
// Cambia los modelos subidos por su especie, sin moverlos ni alterar su tamaño.
export function replaceOldPlants(objects) {
  for (const object of objects) {
    const swap = replaced[object.type];
    if (!swap || !flora[swap.type]) continue;
    const ratio = swap.height / flora[swap.type].heightM;
    object.type = swap.type;
    object.scale = object.scale.map(value => +(value * ratio).toFixed(5));
    object.layer ||= 'vegetacion'; object.category = 'vegetation';
    const seed = object.legacyId ?? [...object.id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
    object.procedural = { seed, variant: seed % flora[swap.type].variants };
    delete object.surfaces;
  }
  return objects;
}
