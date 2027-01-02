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

const SCALES = [1, 1, 0.8, 1.3, 1, 1, 0.45, 0.8, 1.1, 0.4, 0.75, 1, 1, 1];
// The existing fourth mask contains grass height in red; its previously
// unused green and blue channels store the two pavement paint weights.
const PAVEMENTS = [
  { index: 12, name: 'Asfalto desgastado', note: 'Pavimento de asfalto con fisuras y árido', channel: 'd.g', colorB: [98, 96, 92], photo: 'asphalt_02', tile: '../materials/photographic/asphalt_02_diff.jpg' },
  { index: 13, name: 'Concreto de calles', note: 'Losas de concreto con juntas, grietas y desconchados', channel: 'd.b', colorB: [162, 158, 148], photo: 'concrete_floor_damaged_01', tile: '../materials/photographic/concrete_floor_damaged_01_diff.jpg' },
];
const RES = 1024;

const CHUNK = `
uniform sampler2D ml_wa;
uniform sampler2D ml_wb;
uniform sampler2D ml_wc;
uniform sampler2D ml_grass;
uniform mediump sampler2DArray ml_soils;
uniform mediump sampler2DArray ml_photos;
uniform mediump sampler2DArray ml_pavementArm;
uniform vec4 ml_bounds;
uniform float ml_brushRadius;
uniform float ml_waterTime;
uniform vec3 ml_brush;
uniform vec3 material_diffuse;
float ml_surfaceHeight;
float ml_surfaceGloss;
// Smooth, non-periodic variation in world metres. Avoid visible square tiles
// by mixing two differently oriented photo samples with a spatially varying weight.
float ml_hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ml_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ml_hash(i), ml_hash(i + vec2(1.,0.)), f.x),
             mix(ml_hash(i + vec2(0.,1.)), ml_hash(i + vec2(1.)), f.x), f.y);
}
vec4 ml_photo(float i, vec2 uv, vec2 dx, vec2 dy, float blend) {
  mat2 rot = mat2(.438, .899, -.899, .438);
  vec4 a = textureGrad(ml_photos, vec3(uv, i), dx * .58, dy * .58);
  vec4 b = textureGrad(ml_photos, vec3(rot * uv * .69 + vec2(.37,.83), i), rot * dx * .40, rot * dy * .40);
  return mix(a, b, smoothstep(.34, .66, blend));
}
// Small irregular aggregate silhouettes and grass tufts remain legible at
// map zoom. Filter their edges according to the projected pixel footprint.
vec2 ml_aggregate(vec2 p, float footprint) {
  vec2 cell = floor(p), f = fract(p);
  float random = ml_hash(cell);
  vec2 center = vec2(.25 + .5 * random, .25 + .5 * ml_hash(cell + vec2(9.3, 5.7)));
  vec2 offset = f - center;
  float angle = random * 6.283185;
  mat2 rotation = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 q = rotation * offset * vec2(1.0, 1.4);
  float radius = .17 + .15 * random;
  float distanceToEdge = max(abs(q.x) * .87 + abs(q.y) * .32, abs(q.y)) - radius;
  float aa = clamp(footprint * .48, .018, .23);
  float body = (1.0 - smoothstep(-aa, aa, distanceToEdge)) * smoothstep(.08,.28,random);
  float bevel = 1.0 - smoothstep(-aa, aa, distanceToEdge + .07);
  float shade = mix(.37, 1.25, smoothstep(-.23,.16,-q.x + q.y * .65));
  return vec2(body, mix(shade, .9 + random * .55, bevel));
}
// Weathered, irregular cracks with antialiased edges and occasional spalling.
float ml_crack(vec2 xz, float pixelSize, float concrete) {
  vec2 p = xz * .52;
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float row = ml_hash(cell);
  float jagged = ml_noise(xz * 2.7) * .16 + ml_noise(xz * .84) * .28;
  float distanceToCrack = abs(f.y - (.29 + row * .35 + jagged));
  float broken = smoothstep(.18,.36,ml_noise(xz * .25 + vec2(17.,9.)));
  float aa = max(.008, pixelSize * .33);
  float crack = (1. - smoothstep(.009, .009 + aa, distanceToCrack)) * broken;
  if (concrete > .5) {
    vec2 slab = abs(fract(xz * vec2(.20,.25) + .5) - .5);
    float joint = 1. - smoothstep(.003, .003 + aa * .4, min(slab.x, slab.y));
    crack = max(crack * .72, joint * .82);
  }
  return crack;
}
void getAlbedo() {
  vec2 xz = vPositionW.xz;
  vec2 wuv = (xz - ml_bounds.xy) * ml_bounds.zw;
  vec4 A = texture2D(ml_wa, wuv), B = texture2D(ml_wb, wuv), C = texture2D(ml_wc, wuv);
  vec4 D = texture2D(ml_grass, wuv);
  float w[14];
  w[0] = A.r; w[1] = A.g; w[2] = A.b; w[3] = A.a; w[4] = B.r; w[5] = B.g; w[6] = B.b; w[7] = B.a; w[8] = C.r; w[9] = C.g; w[10] = C.b; w[11] = C.a; w[12] = D.g; w[13] = D.b;
  float s[14];
  s[0] = ${SCALES[0].toFixed(3)}; s[1] = ${SCALES[1].toFixed(3)}; s[2] = ${SCALES[2].toFixed(3)}; s[3] = ${SCALES[3].toFixed(3)};
  s[4] = ${SCALES[4].toFixed(3)}; s[5] = ${SCALES[5].toFixed(3)}; s[6] = ${SCALES[6].toFixed(3)}; s[7] = ${SCALES[7].toFixed(3)};
  s[8] = ${SCALES[8].toFixed(3)}; s[9] = ${SCALES[9].toFixed(3)}; s[10] = ${SCALES[10].toFixed(3)}; s[11] = ${SCALES[11].toFixed(3)}; s[12] = 1.0; s[13] = 1.0;
  // Large patches give the aerial view texture and colour separation. The
  // finer samples retain mineral grains and grass blades at ground level.
  float patchNoise = ml_noise(xz * .11) * .62 + ml_noise(xz * .035) * .38;
  float blend = smoothstep(.19, .81, ml_noise(xz * .26));
  // Aerial-scale variation survives mip filtering of the centimetre detail.
  float pixelSize = max(length(dFdx(xz)), length(dFdy(xz)));
  float clumps = ml_noise(xz * 1.15) * .64 + ml_noise(xz * .47) * .36;
  float mottling = mix(1.0, mix(.57, 1.43, clumps), 1.0 - smoothstep(.65, 2.5, pixelSize));
  vec2 warp = vec2(ml_noise(xz * .19), ml_noise(xz * .19 + vec2(17.2, 9.1))) - .5;
  float aerial = smoothstep(.025, .22, pixelSize);
  vec2 detailUV = xz * mix(.39, .145, aerial) + warp * .45;
  vec2 dx = dFdx(detailUV), dy = dFdy(detailUV);
  vec3 soil = vec3(0.0);
  float sum = 0.0, relief = 0.0, gloss = 0.0;
  // Fixed world scale and antialiasing keep the detail stable while orbiting.
  vec2 chips = ml_aggregate(xz * 3.8 + warp * 2.0, pixelSize * 3.8);
  vec2 tufts = ml_aggregate(xz * 2.9 + warp * 2.6, pixelSize * 2.9);
  float grassHeight = D.r * .65;
  float aggregateFade = 1.0 - smoothstep(.26, .8, pixelSize);
  float weights[14];
  for (int i = 0; i < 14; i++) {
    // Break up soft brush boundaries without altering the stored design.
    weights[i] = pow(w[i], 1.22);
    sum += weights[i];
  }
  for (int i = 0; i < 14; i++) {
    if (weights[i] > .002 || (sum < .002 && i == 0)) {
      float weight = sum < .002 ? 1.0 : weights[i] / sum;
      vec3 color;
      if (i >= 12) {
        // Photograph scale remains fixed in world metres; blend a second
        // orientation to break repetitions. ARM is linear AO/roughness/metal.
        vec2 roadUV = xz * (i == 12 ? .333 : .20) + warp * .12;
        vec2 roadDx = dFdx(roadUV), roadDy = dFdy(roadUV);
        vec4 detail = ml_photo(float(i), roadUV, roadDx, roadDy, blend);
        vec3 arm = textureGrad(ml_pavementArm, vec3(roadUV, float(i - 12)), roadDx*.65, roadDy*.65).rgb;
        float crack = ml_crack(xz, pixelSize, float(i - 12));
        float wear = mix(.82, 1.15, patchNoise);
        vec3 roadColor = detail.rgb;
        if (i == 13) {
          float luminance = dot(roadColor, vec3(.2126,.7152,.0722));
          // Concrete is mineral grey with a warm undertone, even where the
          // photographed sample contains brown stains.
          roadColor = mix(roadColor, vec3(luminance) * vec3(1.07,1.02,.94), .78) * 1.65;
        }
        color = roadColor * wear * mix(.60, 1.0, arm.r) * (1.0 - .58 * crack);
        relief += ((detail.a - .5) * .55 - crack * .13) * weight;
        gloss += clamp(1.0 - arm.g, .025, .35) * weight;
      } else if (i == 6 || i == 9) {
        float waves=sin(xz.x*.7+xz.y*.35+ml_waterTime*1.7)*.5+sin(xz.y*1.2-xz.x*.3-ml_waterTime*1.2)*.28;
        float ripple=pow(max(0.0,sin(xz.x*1.8+xz.y*2.1-ml_waterTime*2.2+waves)),8.0);
        color=mix(i==6?vec3(.045,.18,.19):vec3(.025,.09,.15),vec3(.20,.38,.36),.2+waves*.13+ripple*.22);
        relief+=waves*.12*weight;
      } else {
        bool grass = i == 0 || i == 1 || i == 11;
        vec2 uv = detailUV * s[i];
        vec4 detail = ml_photo(float(i), uv, dx * s[i], dy * s[i], blend);
        if (grass && grassHeight > .005) {
          vec3 viewDir = normalize(view_position - vPositionW);
          vec2 offset = viewDir.xz / max(.35, abs(viewDir.y)) * grassHeight * .48;
          // Height-map parallax: trace toward the apparent top of the grass.
          for (int step = 0; step < 4; step++) {
            float depth = float(step + 1) * .25;
            if (depth >= 1.0 - detail.a) break;
            detail = ml_photo(float(i), uv - offset * depth, dx * s[i], dy * s[i], blend);
          }
        }
        float grain = dot(detail.rgb, vec3(.299,.587,.114));
        float textureContrast = clamp(.38 + grain * 2.55, .46, 1.85);
        vec3 dark, light;
        if (i == 0 || i == 11) { dark = vec3(.048,.085,.019); light = vec3(.23,.31,.070); }
        else if (i == 1) { dark = vec3(.19,.17,.065); light = vec3(.43,.38,.17); }
        else if (i == 2 || i == 10) { dark = vec3(.23,.16,.085); light = vec3(.43,.33,.19); }
        else if (i == 3) { dark = vec3(.21,.20,.16); light = vec3(.54,.51,.39); }
        else if (i == 4 || i == 8) { dark = vec3(.15,.14,.10); light = vec3(.43,.37,.26); }
        else if (i == 5) { dark = vec3(.08,.10,.035); light = vec3(.26,.26,.10); }
        else { dark = vec3(.33,.25,.14); light = vec3(.57,.46,.29); }
        color = mix(dark, light, patchNoise) * textureContrast * mottling;
        // Retain the photographic hue selectively; use a distinct palette
        // for every designed land use even when sharing the same source photo.
        color = mix(color, color * detail.rgb / max(grain, .06), .24);
        if (i == 3 || i == 4 || i == 8) {
          float stone = chips.x * aggregateFade * smoothstep(.035, .13, pixelSize);
          color = mix(color * (1.0 - .13 * aggregateFade), mix(dark, light, .8) * chips.y, stone * .72);
        } else if (i == 0 || i == 1 || i == 5 || i == 11) {
          float tuft = tufts.x * aggregateFade * smoothstep(.035, .13, pixelSize);
          color = mix(color, mix(dark * .62, light * 1.15, clamp(tufts.y - .35, 0., 1.)), tuft * .57);
          if (grass && grassHeight > .005) {
            float raised = smoothstep(.22, .75, detail.a);
            color *= mix(1.0, .52 + raised * .95, clamp(grassHeight * 2.5, 0., 1.));
            color = mix(color, mix(dark, light, raised) * (.6 + tufts.y * .5), tuft * clamp(grassHeight * 2., 0., 1.));
          }
        }
        relief += ((detail.a - .5) * (1.0 + (grass ? grassHeight * 8.0 : 0.0)) + (clumps - .5) * .18) * weight;
      }
      if (i < 12) gloss += (i==6 || i==9 ? .83 : .12) * weight;
      soil += color * weight;
    }
  }
  ml_surfaceHeight = relief;
  ml_surfaceGloss = gloss;
  dAlbedo = soil * material_diffuse;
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
  if (urls?.d) {
    const response = await fetch(urls.d);
    if (!response.ok) throw Error(`máscara d: ${response.status}`);
    out.d = new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (out.d.length !== RES * RES * 4) throw Error('máscara d: tamaño inválido');
  }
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
  const soilDefinitions = [...soilsInfo.soils, ...PAVEMENTS];

  function heightAt(x, z) {
    const fx = pc.math.clamp((x - x0) / W * (H.NX - 1), 0, H.NX - 1), fz = pc.math.clamp((z - z0) / D * (H.NZ - 1), 0, H.NZ - 1);
    const ix = Math.min(H.NX - 2, Math.floor(fx)), iz = Math.min(H.NZ - 2, Math.floor(fz)), tx = fx - ix, tz = fz - iz;
    const e = (i, j) => H.elev[j * H.NX + i];
    return (e(ix, iz) * (1 - tx) + e(ix + 1, iz) * tx) * (1 - tz) + (e(ix, iz + 1) * (1 - tx) + e(ix + 1, iz + 1) * tx) * tz - (H.elevBase ?? 0);
  }

  // Malla
  const SX = (H.NX - 1) * 3 + 1, SZ = (H.NZ - 1) * 3 + 1;
  // Para las llantas importa la cara dibujada, no la superficie bilineal
  // entre las cuatro esquinas de la celda.
  function wheelHeightAt(x, z) {
    const u = pc.math.clamp((x - x0) / W, 0, 1) * (SX - 1);
    const v = pc.math.clamp((z - z0) / D, 0, 1) * (SZ - 1);
    const i = Math.min(SX - 2, Math.floor(u)), j = Math.min(SZ - 2, Math.floor(v));
    const a = 3 * (j * SX + i) + 1, b = a + 3, c = a + 3 * SX, d = c + 3;
    const tx = u - i, tz = v - j;
    return tx + tz <= 1
      ? positions[a] * (1 - tx - tz) + positions[b] * tx + positions[c] * tz
      : positions[d] * (tx + tz - 1) + positions[b] * (1 - tz) + positions[c] * (1 - tx);
  }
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
    'forrest_ground_01',null,'sand_01','dry_ground_rocks',null,'dirt','sparse_grass', ...PAVEMENTS.map(s => s.photo)];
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
  const photoLayers = await Promise.all(photoTypes.map((type, index) => photoFor(type, soilDefinitions[index])));
  const photos = new pc.Texture(device, {
    name: 'suelo-fotografico', width: photoSize, height: photoSize, arrayLength: photoLayers.length,
    format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT,
    anisotropy: Math.min(16, device.maxAnisotropy || 1), minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR, levels: [photoLayers],
  });
  const arms = await Promise.all(PAVEMENTS.map(s => decodeTile(worldBase + 'materials/photographic/' + s.photo + '_arm.jpg', photoSize)));
  const pavementArm = new pc.Texture(device, {
    name: 'pavement-arm', width: photoSize, height: photoSize, arrayLength: arms.length,
    format: pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT,
    anisotropy: Math.min(16, device.maxAnisotropy || 1), minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR, levels: [arms.map(a => a.data)],
  });
  const masks = localMasks || await loadMasks(worldBase, masksUrls);
  masks.d ??= new Uint8Array(RES * RES * 4);
  const maskTex = {};
  for (const k of ['a', 'b', 'c', 'd']) {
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
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('glossPS', 'void getGlossiness() { dGlossiness = ml_surfaceGloss + 0.0000001; }');
  mat.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('normalPS', `
    void getNormal() {
      vec3 dx = dFdx(vPositionW);
      vec3 dy = dFdy(vPositionW);
      vec3 n = normalize(dVertexNormalW);
      vec3 alongX = cross(dy, n), alongY = cross(n, dx);
      float det = dot(dx, alongX);
      vec3 gradient = alongX * dFdx(ml_surfaceHeight) + alongY * dFdy(ml_surfaceHeight);
      float fade = 1.0 - smoothstep(.45, 1.8, max(length(dx), length(dy)));
      dNormalW = normalize(n - clamp(sign(det) * gradient / max(abs(det), .00001), vec3(-2.0), vec3(2.0)) * fade * .16);
    }
  `);
  mat.shaderChunksVersion = '2.24';
  mat.setParameter('ml_wa', maskTex.a); mat.setParameter('ml_wb', maskTex.b); mat.setParameter('ml_wc', maskTex.c);
  mat.setParameter('ml_soils', soils);
  mat.setParameter('ml_photos', photos);
  mat.setParameter('ml_pavementArm', pavementArm);
  mat.setParameter('ml_grass', maskTex.d);
  mat.setParameter('ml_bounds', [x0, z0, 1 / W, 1 / D]);
  mat.setParameter('ml_brushRadius', 0);
  mat.setParameter('ml_waterTime', 0);
  mat.setParameter('ml_brush', [0, 0, 0]);
  mat.update();

  const entity = new pc.Entity('terreno');
  entity.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: true, receiveShadows: true });
  app.root.addChild(entity);
  let waterTime=0,waterFrame=0;
  app.on('update',dt=>{if(document.hidden||app.ambientPaused)return;waterTime+=dt;waterFrame+=dt;if(waterFrame<.05)return;waterFrame=0;mat.setParameter('ml_waterTime',waterTime%3600);app.renderNextFrame=true;});

  // The growth texture also drives actual tapered grass blades. Meshes are
  // rebuilt in small tiles only where the brush has changed the growth mask.
  const grassRoot = new pc.Entity('pasto-crecido');
  app.root.addChild(grassRoot);
  const grassMaterial = new pc.StandardMaterial();
  grassMaterial.diffuse.set(0.43, 0.55, 0.18);
  grassMaterial.diffuseVertexColor = true;
  grassMaterial.gloss = .08;
  grassMaterial.cull = pc.CULLFACE_NONE;
  grassMaterial.update();
  const grassMeshes = new Map(), grassDirty = new Set();
  const grassTile = 32, grassTiles = RES / grassTile;
  function rebuildGrass(key) {
    const previous = grassMeshes.get(key);
    if (previous) { previous.entity.destroy(); previous.mesh.destroy(); grassMeshes.delete(key); }
    const positions = [], colors = [];
    const sx = key % grassTiles * grassTile, sz = Math.floor(key / grassTiles) * grassTile;
    for (let j = sz; j < sz + grassTile; j++) for (let i = sx; i < sx + grassTile; i++) {
      const height = masks.d[(j * RES + i) * 4] / 255 * .65;
      if (height < .035) continue;
      const seed = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      const random = seed - Math.floor(seed);
      const x = x0 + (i + .15 + random * .7) / RES * W;
      const z = z0 + (j + .85 - random * .7) / RES * D;
      const y = heightAt(x, z) + .015;
      for (let blade = 0; blade < 3; blade++) {
        const angle = random * 6.283 + blade * 2.094;
        const width = .035 + height * .055;
        const dx = Math.cos(angle) * width, dz = Math.sin(angle) * width;
        const tipHeight = height * (.65 + blade * .17);
        positions.push(x-dx,y,z-dz, x+dx,y,z+dz, x+dz*2,y+tipHeight,z-dx*2);
        colors.push(.48,.58,.23,1, .48,.58,.23,1, .88,.97,.48,1);
      }
    }
    if (!positions.length) return;
    const mesh = new pc.Mesh(device);
    mesh.setPositions(positions); mesh.setNormals(pc.calculateNormals(positions, Array.from({length:positions.length/3},(_,i)=>i))); mesh.setColors(colors);
    mesh.update(pc.PRIMITIVE_TRIANGLES);
    const entity = new pc.Entity();
    entity.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, grassMaterial)], castShadows: false, receiveShadows: true });
    grassRoot.addChild(entity);
    grassMeshes.set(key, { entity, mesh });
  }
  function dirtyGrass(r) {
    for (let j = Math.floor(r.ya / grassTile); j <= Math.floor(r.yb / grassTile); j++)
      for (let i = Math.floor(r.xa / grassTile); i <= Math.floor(r.xb / grassTile); i++) grassDirty.add(j * grassTiles + i);
  }
  for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
    if (masks.d[(j * RES + i) * 4]) grassDirty.add(Math.floor(j / grassTile) * grassTiles + Math.floor(i / grassTile));
  }
  for (const key of grassDirty) rebuildGrass(key);
  grassDirty.clear();

  // -------------------------------------------------------------- pincel
  const CH = soilDefinitions.map(s => ({ mask: s.channel[0], c: 'rgba'.indexOf(s.channel[2]) }));
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function region(cx, cz, radius) {
    const px = (cx - x0) / W * RES, pz = (cz - z0) / D * RES, rx = radius / W * RES, rz = radius / D * RES;
    return { px, pz, rx, rz, xa: Math.max(0, Math.floor(px - rx - 2)), xb: Math.min(RES - 1, Math.ceil(px + rx + 2)), ya: Math.max(0, Math.floor(pz - rz - 2)), yb: Math.min(RES - 1, Math.ceil(pz + rz + 2)) };
  }
  function snapshot(r) {
    const s = {};
    for (const k of ['a', 'b', 'c', 'd']) {
      const rows = [];
      for (let y = r.ya; y <= r.yb; y++) rows.push(masks[k].slice((y * RES + r.xa) * 4, (y * RES + r.xb + 1) * 4));
      s[k] = rows;
    }
    return { r: { xa: r.xa, xb: r.xb, ya: r.ya, yb: r.yb }, s };
  }
  function restore(snap) {
    const { r, s } = snap;
    for (const k of ['a', 'b', 'c', 'd']) s[k]?.forEach((row, i) => masks[k].set(row, ((r.ya + i) * RES + r.xa) * 4));
    dirtyGrass(r);
    upload();
  }
  // Agrupa las subidas de las máscaras mientras se arrastra el pincel.
  let pendingUpload = false;
  function upload() {
    if (pendingUpload) return;
    pendingUpload = true;
    setTimeout(() => { pendingUpload = false; for (const k of ['a', 'b', 'c', 'd']) maskTex[k].upload(); for (const key of grassDirty) rebuildGrass(key); grassDirty.clear(); app.renderNextFrame = true; }, 34);
  }
  const channels = [masks.a, masks.b, masks.c, masks.d];
  const channelIds = { a: 0, b: 1, c: 2, d: 3 };
  // soil = índice 0–11; blend 0.1–0.75 = ancho del borde orgánico; strength 0–1
  function paint(cx, cz, { soil, radius, blend = 0.4, strength = 0.6, grassHeight = 0 }) {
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
      const growth = Math.round(pc.math.clamp(grassHeight, 0, 65) / 65 * 255);
      const nextGrowth = Math.round(masks.d[p] + (growth - masks.d[p]) * f);
      if (nextGrowth !== masks.d[p]) {
        masks.d[p] = nextGrowth;
        grassDirty.add(Math.floor(y / grassTile) * grassTiles + Math.floor(x / grassTile));
      }
      for (let layer = 0; layer < channels.length; layer++) {
        const m = channels[layer];
        for (let c = layer === 3 ? 1 : 0; c < (layer === 3 ? 3 : 4); c++) {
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
    for (const k of ['a', 'b', 'c', 'd']) {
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

  const grid = { x0, z0, stepX: W / (SX - 1), stepZ: D / (SZ - 1) };
  return { entity, grid, heightAt, wheelHeightAt, surfaceAt, soils: soilDefinitions.map((soil, i) => ({ ...soil, preview: photoTypes[i] ? `materials/photographic/${photoTypes[i]}_diff.jpg` : `terrain/${soil.tile}` })), paint, snapshot, restore, region, setBrush, serialize, masks, worldBase };
}
