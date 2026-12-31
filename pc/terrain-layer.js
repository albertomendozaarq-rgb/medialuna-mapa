// Media Luna · terreno con 12 suelos pintables (PlayCanvas)
// ------------------------------------------------------------------------
// Port del sistema del mapa original (terrain.js) a PlayCanvas:
//  · Topografía INEGI a 2× de resolución.
//  · 12 suelos con textura repetible (Pradera, Pasto seco, Tierra de
//    sendero, Grava…) mezclados por 3 máscaras RGBA de 1024² — el mismo
//    formato de siempre, así que los caminos y zonas ya pintadas se conservan.
//  · Cada suelo se muestrea 3 veces a distinta escala y giro: no se nota la
//    repetición (técnica del mapa original).
//  · Sólo se leen los suelos con peso > 0 en cada píxel (rápido en móviles).
//  · Pincel con borde orgánico, borrador, deshacer por trazo.
import * as pc from 'playcanvas';

const SCALES = [1, 1, 0.8, 1.3, 1, 1, 0.45, 0.8, 1.1, 0.4, 0.75, 1];
const RES = 1024;

const CHUNK = `
uniform sampler2D ml_wa;
uniform sampler2D ml_wb;
uniform sampler2D ml_wc;
uniform mediump sampler2DArray ml_soils;
uniform mediump sampler2DArray ml_photos;
uniform vec4 ml_bounds;
uniform float ml_brushRadius;
uniform vec3 ml_brush;
uniform vec3 material_diffuse;
float ml_surfaceHeight;
vec3 ml_layer(float i, vec2 uv, vec2 gx, vec2 gy) {
  mat2 r1 = mat2(.819, .574, -.574, .819);
  mat2 r2 = mat2(.342, -.940, .940, .342);
  vec3 a = textureGrad(ml_soils, vec3(uv, i), gx, gy).rgb;
  vec3 b = textureGrad(ml_soils, vec3(r1 * uv * .613 + vec2(.173, .417), i), r1 * gx * .613, r1 * gy * .613).rgb;
  vec3 c = textureGrad(ml_soils, vec3(r2 * uv * .277 + vec2(.619, .091), i), r2 * gx * .277, r2 * gy * .277).rgb;
  return a * .34 + b * .38 + c * .28;
}
void getAlbedo() {
  vec2 xz = vPositionW.xz;
  vec2 wuv = (xz - ml_bounds.xy) * ml_bounds.zw;
  vec4 A = texture2D(ml_wa, wuv), B = texture2D(ml_wb, wuv), C = texture2D(ml_wc, wuv);
  float w[12];
  w[0] = A.r; w[1] = A.g; w[2] = A.b; w[3] = A.a; w[4] = B.r; w[5] = B.g; w[6] = B.b; w[7] = B.a; w[8] = C.r; w[9] = C.g; w[10] = C.b; w[11] = C.a;
  float s[12];
  s[0] = ${SCALES[0].toFixed(3)}; s[1] = ${SCALES[1].toFixed(3)}; s[2] = ${SCALES[2].toFixed(3)}; s[3] = ${SCALES[3].toFixed(3)};
  s[4] = ${SCALES[4].toFixed(3)}; s[5] = ${SCALES[5].toFixed(3)}; s[6] = ${SCALES[6].toFixed(3)}; s[7] = ${SCALES[7].toFixed(3)};
  s[8] = ${SCALES[8].toFixed(3)}; s[9] = ${SCALES[9].toFixed(3)}; s[10] = ${SCALES[10].toFixed(3)}; s[11] = ${SCALES[11].toFixed(3)};
  vec2 u = xz * .017;
  vec2 gx = dFdx(u), gy = dFdy(u);
  vec3 soil = vec3(0.0);
  float sum = 0.0;
  float relief = 0.0;
  vec2 detailUV = xz * .48;
  float detailFade = 1.0 - smoothstep(.12, 1.2, max(length(dFdx(xz)), length(dFdy(xz))));
  vec2 dx = dFdx(detailUV), dy = dFdy(detailUV);
  for (int i = 0; i < 12; i++) {
    if (w[i] > 0.0) {
      vec3 broad = ml_layer(float(i), u * s[i], gx * s[i], gy * s[i]);
      if (i != 6 && i != 9) {
        vec4 detail = textureGrad(ml_photos, vec3(detailUV * s[i], float(i)), dx * s[i], dy * s[i]);
        relief += detail.a * w[i] * detailFade;
        vec3 tint = (i == 0 || i == 11) ? vec3(.78, .96, .72) : vec3(1.06, .98, .87);
        broad = mix(broad * .72, detail.rgb * tint, .92 * detailFade);
      }
      soil += broad * w[i];
      sum += w[i];
    }
  }
  ml_surfaceHeight = relief / max(sum, .001);
  soil = sum > 0.001 ? soil / sum : ml_layer(0.0, u, gx, gy);
  float macro = .94 + .06 * sin(xz.x * .009 + sin(xz.y * .007)) * sin(xz.y * .011);
  dAlbedo = soil * macro * material_diffuse;
  // Anillo del pincel (sólo en el editor, radio 0 = oculto)
  if (ml_brushRadius > 0.0) {
    float d = abs(length(xz - ml_brush.xz) - ml_brushRadius);
    dAlbedo = mix(dAlbedo, vec3(1.0, 0.92, 0.6), smoothstep(0.35 + ml_brushRadius * 0.012, 0.0, d) * 0.85);
  }
}
`;

async function loadMasks(base, urls) {
  const out = {};
  await Promise.all(['a', 'b', 'c'].map(async k => {
    const r = await fetch(urls?.[k] || `${base}terrain/masks/${k}.rgba.gz`);
    if (!r.ok) throw Error(`máscara ${k}: ${r.status}`);
    const stream = r.body.pipeThrough(new DecompressionStream('gzip'));
    out[k] = new Uint8Array(await new Response(stream).arrayBuffer());
    if (out[k].length !== RES * RES * 4) throw Error(`máscara ${k}: tamaño ${out[k].length}`);
  }));
  return out;
}

async function decodeTile(url, size = 0) {
  const img = await createImageBitmap(await (await fetch(url)).blob());
  const width = size || img.width, height = size || img.height;
  const c = new OffscreenCanvas(width, height), x = c.getContext('2d');
  try {
    x.drawImage(img, 0, 0, width, height);
    return { w: width, h: height, data: new Uint8Array(x.getImageData(0, 0, width, height).data.buffer) };
  } finally { img.close(); }
}

export async function createTerrain(app, { worldBase, heightmap, masksUrls = null, localMasks = null }) {
  const device = app.graphicsDevice, H = heightmap, { x0, x1, z0, z1 } = H.bounds;
  const W = x1 - x0, D = z1 - z0;
  const soilsInfo = await fetch(worldBase + 'terrain/soils.json').then(r => r.json());

  function heightAt(x, z) {
    const fx = pc.math.clamp((x - x0) / W * (H.NX - 1), 0, H.NX - 1), fz = pc.math.clamp((z - z0) / D * (H.NZ - 1), 0, H.NZ - 1);
    const ix = Math.min(H.NX - 2, Math.floor(fx)), iz = Math.min(H.NZ - 2, Math.floor(fz)), tx = fx - ix, tz = fz - iz;
    const e = (i, j) => H.elev[j * H.NX + i];
    return (e(ix, iz) * (1 - tx) + e(ix + 1, iz) * tx) * (1 - tz) + (e(ix, iz + 1) * (1 - tx) + e(ix + 1, iz + 1) * tx) * tz - (H.elevBase ?? 0);
  }

  // Malla
  const SX = (H.NX - 1) * 3 + 1, SZ = (H.NZ - 1) * 3 + 1;
  const positions = [], indices = [];
  for (let j = 0; j < SZ; j++) for (let i = 0; i < SX; i++) {
    const x = x0 + i / (SX - 1) * W, z = z0 + j / (SZ - 1) * D;
    positions.push(x, heightAt(x, z), z);
  }
  for (let j = 0; j < SZ - 1; j++) for (let i = 0; i < SX - 1; i++) {
    const a = j * SX + i, b = a + 1, c = a + SX, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const mesh = new pc.Mesh(device);
  mesh.setPositions(positions); mesh.setIndices(indices);
  mesh.setNormals(pc.calculateNormals(positions, indices));
  mesh.update(pc.PRIMITIVE_TRIANGLES);

  // Texturas: 12 suelos en un arreglo (1 sola unidad de textura) + 3 máscaras.
  const tiles = await Promise.all(soilsInfo.soils.map(s => decodeTile(worldBase + 'terrain/' + s.tile)));
  const soils = new pc.Texture(device, {
    name: 'suelos', width: tiles[0].w, height: tiles[0].h, arrayLength: tiles.length, format: pc.PIXELFORMAT_SRGBA8,
    mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, anisotropy: 8,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, levels: [tiles.map(t => t.data)],
  });
  // Fotografías de suelo de 2–3 m, con altura lineal en el canal alfa.
  const photoTypes = ['sparse_grass','withered_grass','dirt','dry_ground_rocks','dry_ground_rocks',
    'forrest_ground_01',null,'sand_01','dry_ground_rocks',null,'dirt','sparse_grass'];
  const photoCache = new Map();
  const photoSize = 512;
  async function photoFor(type, fallback) {
    if (!type) return new Uint8Array(photoSize * photoSize * 4);
    if (!photoCache.has(type)) {
      const dir = worldBase + 'materials/photographic/' + type;
      photoCache.set(type, Promise.all([decodeTile(dir + '_diff.jpg', photoSize), decodeTile(dir + '_disp.jpg', photoSize)])
        .then(([color, height]) => {
          for (let i = 0; i < color.data.length; i += 4) color.data[i + 3] = height.data[i];
          return color.data;
        }).catch(async () => {
          const original = await decodeTile(worldBase + 'terrain/' + fallback.tile, photoSize);
          for (let i = 0; i < original.data.length; i += 4) original.data[i + 3] = original.data[i];
          return original.data;
        }));
    }
    return photoCache.get(type);
  }
  const photoLayers = await Promise.all(photoTypes.map((type, index) => photoFor(type, soilsInfo.soils[index])));
  const photos = new pc.Texture(device, {
    name: 'suelo-fotografico', width: photoSize, height: photoSize, arrayLength: photoLayers.length,
    format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT,
    anisotropy: Math.min(16, device.maxAnisotropy || 1), minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR, levels: [photoLayers],
  });
  const masks = localMasks || await loadMasks(worldBase, masksUrls);
  const maskTex = {};
  for (const k of ['a', 'b', 'c']) {
    maskTex[k] = new pc.Texture(device, {
      name: `mascara-${k}`, width: RES, height: RES, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
      minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      levels: [masks[k]],
    });
  }

  const mat = new pc.StandardMaterial();
  mat.diffuse = new pc.Color(1, 1, 1);
  mat.gloss = 0.12; mat.metalness = 0; mat.useMetalness = true;
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('diffusePS', CHUNK);
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('normalPS', `
    void getNormal() {
      vec3 dx = dFdx(vPositionW);
      vec3 dy = dFdy(vPositionW);
      vec3 n = normalize(dVertexNormalW);
      vec3 alongX = cross(dy, n), alongY = cross(n, dx);
      float det = dot(dx, alongX);
      vec3 gradient = alongX * dFdx(ml_surfaceHeight) + alongY * dFdy(ml_surfaceHeight);
      float fade = 1.0 - smoothstep(.45, 1.8, max(length(dx), length(dy)));
      dNormalW = normalize(n - clamp(sign(det) * gradient / max(abs(det), .00001), vec3(-2.0), vec3(2.0)) * fade * .28);
    }
  `);
  mat.shaderChunksVersion = '2.24';
  mat.setParameter('ml_wa', maskTex.a); mat.setParameter('ml_wb', maskTex.b); mat.setParameter('ml_wc', maskTex.c);
  mat.setParameter('ml_soils', soils);
  mat.setParameter('ml_photos', photos);
  mat.setParameter('ml_bounds', [x0, z0, 1 / W, 1 / D]);
  mat.setParameter('ml_brushRadius', 0);
  mat.setParameter('ml_brush', [0, 0, 0]);
  mat.update();

  const entity = new pc.Entity('terreno');
  entity.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: false, receiveShadows: true });
  app.root.addChild(entity);

  // -------------------------------------------------------------- pincel
  const CH = soilsInfo.soils.map(s => ({ mask: s.channel[0], c: 'rgba'.indexOf(s.channel[2]) }));
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function region(cx, cz, radius) {
    const px = (cx - x0) / W * RES, pz = (cz - z0) / D * RES, rx = radius / W * RES, rz = radius / D * RES;
    return { px, pz, rx, rz, xa: Math.max(0, Math.floor(px - rx - 2)), xb: Math.min(RES - 1, Math.ceil(px + rx + 2)), ya: Math.max(0, Math.floor(pz - rz - 2)), yb: Math.min(RES - 1, Math.ceil(pz + rz + 2)) };
  }
  function snapshot(r) {
    const s = {};
    for (const k of ['a', 'b', 'c']) {
      const rows = [];
      for (let y = r.ya; y <= r.yb; y++) rows.push(masks[k].slice((y * RES + r.xa) * 4, (y * RES + r.xb + 1) * 4));
      s[k] = rows;
    }
    return { r: { xa: r.xa, xb: r.xb, ya: r.ya, yb: r.yb }, s };
  }
  function restore(snap) {
    const { r, s } = snap;
    for (const k of ['a', 'b', 'c']) s[k].forEach((row, i) => masks[k].set(row, ((r.ya + i) * RES + r.xa) * 4));
    upload();
  }
  // Agrupa las subidas de las tres máscaras mientras se arrastra el pincel.
  let pendingUpload = false;
  function upload() {
    if (pendingUpload) return;
    pendingUpload = true;
    setTimeout(() => { pendingUpload = false; for (const k of ['a', 'b', 'c']) maskTex[k].upload(); app.renderNextFrame = true; }, 34);
  }
  const channels = [masks.a, masks.b, masks.c];
  const channelIds = { a: 0, b: 1, c: 2 };
  // soil = índice 0–11; blend 0.1–0.75 = ancho del borde orgánico; strength 0–1
  function paint(cx, cz, { soil, radius, blend = 0.4, strength = 0.6 }) {
    const r = region(cx, cz, radius), target = CH[soil], targetIndex = channelIds[target.mask];
    for (let y = r.ya; y <= r.yb; y++) for (let x = r.xa; x <= r.xb; x++) {
      const dx = (x - r.px) / r.rx, dy = (y - r.pz) / r.rz, distance2 = dx * dx + dy * dy;
      if (distance2 > 1) continue;
      const d = Math.sqrt(distance2);
      // Borde orgánico: el radio varía con un ruido determinista.
      const edge = 1 - blend * (0.55 + 0.45 * hash(Math.floor(x / 3), Math.floor(y / 3)));
      const f = strength * (d <= edge ? 1 : 1 - (d - edge) / (1 - edge));
      if (f <= 0) continue;
      const p = (y * RES + x) * 4;
      for (let layer = 0; layer < channels.length; layer++) {
        const m = channels[layer];
        for (let c = 0; c < 4; c++) {
          const goal = layer === targetIndex && c === target.c ? 255 : 0;
          m[p + c] = Math.round(m[p + c] + (goal - m[p + c]) * f);
        }
      }
    }
    upload();
    return r;
  }
  function setBrush(x, z, radius) { mat.setParameter('ml_brushRadius', radius); mat.setParameter('ml_brush', [x, 0, z]); }

  async function serialize() {
    const out = {};
    for (const k of ['a', 'b', 'c']) {
      const stream = new Blob([masks[k]]).stream().pipeThrough(new CompressionStream('gzip'));
      out[k] = await new Response(stream).blob();
    }
    return out;
  }

  function surfaceAt(x, z) {
    if (x < x0 || x > x1 || z < z0 || z > z1) return -1;
    const px = Math.min(RES - 1, Math.floor((x - x0) / W * RES));
    const pz = Math.min(RES - 1, Math.floor((z - z0) / D * RES));
    const offset = (pz * RES + px) * 4;
    let best = 0, weight = 0;
    CH.forEach(({ mask, c }, index) => {
      const value = masks[mask][offset + c];
      if (value > weight) { best = index; weight = value; }
    });
    return best;
  }

  return { entity, heightAt, surfaceAt, soils: soilsInfo.soils, paint, snapshot, restore, region, setBrush, serialize, masks, worldBase };
}
