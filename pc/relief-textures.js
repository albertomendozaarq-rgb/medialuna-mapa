import * as pc from 'playcanvas';

export const stoneTexture = 'piedra-rancho';
export const woodTexture = 'madera-fotografica';
export const photographedFinishes = { 'corteza-real': 'eucalyptus_bark', 'tejido-denim': 'denim_fabric', 'cuero-natural': 'brown_leather', 'metal-desgastado': 'rusty_painted_metal', 'pintura-descamada': 'peeling_painted_wall' };
export const ranchMaterials = [
  { id: 'corteza-real', name: 'Corteza natural', file: 'photographic/eucalyptus_bark_diff.jpg', roughness: .93, bump: 1.2, relief: .04 },
  { id: 'tejido-denim', name: 'Tela y mezclilla', file: 'photographic/denim_fabric_diff.jpg', roughness: .92, bump: .6, relief: .015 },
  { id: 'cuero-natural', name: 'Cuero envejecido', file: 'photographic/brown_leather_diff.jpg', roughness: .8, bump: .55, relief: .018 },
  { id: 'metal-desgastado', name: 'Metal oxidado y pintado', file: 'photographic/rusty_painted_metal_diff.jpg', roughness: .72, bump: .8, relief: .035, metalness: .45 },
  { id: 'pintura-descamada', name: 'Pintura descamada', file: 'photographic/peeling_painted_wall_diff.jpg', roughness: .88, bump: 1.05, relief: .045 },
  { id: woodTexture, name: 'Madera envejecida fotográfica', file: 'photographic/rough_wood_diff.jpg', roughness: .85, bump: 1.2, relief: .045 },
  { id: stoneTexture, name: 'Muro de piedra', file: 'stone-wall/diff.jpg', roughness: .88, bump: 1.3, relief: .075 },
  { id: 'adobe', name: 'Adobe crudo', roughness: .92, bump: 1.1, relief: .05 },
  { id: 'cal', name: 'Cal y estuco', roughness: .85, bump: .65, relief: .025 },
  { id: 'cantera', name: 'Cantera rosa', roughness: .86, bump: .95, relief: .04 },
  { id: 'basalto', name: 'Basalto', roughness: .8, bump: 1.15, relief: .055 },
  { id: 'ladrillo', name: 'Ladrillo envejecido', roughness: .89, bump: 1.25, relief: .07 },
  { id: 'teja', name: 'Teja de barro', roughness: .76, bump: .9, relief: .055 },
  { id: 'encino', name: 'Madera de encino', roughness: .75, bump: .9, relief: .045 },
  { id: 'pino', name: 'Pino claro', roughness: .68, bump: .8, relief: .04 },
  { id: 'concreto', name: 'Concreto aparente', roughness: .83, bump: .85, relief: .035 },
  { id: 'corten', name: 'Acero corten', roughness: .79, bump: .75, relief: .035, metalness: .55 },
];
const presets = new Map(ranchMaterials.map(item => [item.id, item]));
export function presetTextureUrl(base, id) {
  const item = presets.get(id);
  return item ? base + 'materials/' + (item.file || `presets/${item.id}.jpg`) : '';
}
export const isPhotoTexture = value => typeof value === 'string' && value.length < 420000 &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);

export async function prepareSurfacePhoto(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', .78);
    if (!isPhotoTexture(url)) throw new Error('Elige una imagen más pequeña.');
    return url;
  } finally { bitmap.close(); }
}

async function pixels(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('No se pudo abrir la textura');
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
  try {
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return { width: image.width, height: image.height, bytes: new Uint8Array(ctx.getImageData(0, 0, image.width, image.height).data.buffer) };
  } finally { image.close(); }
}

function texture(device, image, srgb = false) {
  return new pc.Texture(device, {
    width: image.width, height: image.height, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
    mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, anisotropy: Math.min(16, device.maxAnisotropy || 1),
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
    levels: [image.bytes],
  });
}

function deriveRelief(image) {
  const { width, height, bytes } = image;
  const normal = new Uint8Array(bytes.length), depth = new Uint8Array(bytes.length);
  const luminance = new Float32Array(width * height);
  for (let i = 0; i < luminance.length; i++) {
    const p = i * 4;
    luminance[i] = (bytes[p] * .2126 + bytes[p + 1] * .7152 + bytes[p + 2] * .0722) / 255;
  }
  const sample = (x, y) => luminance[((y + height) % height) * width + ((x + width) % width)];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const dx = (sample(x - 1, y) - sample(x + 1, y)) * 3;
    const dy = (sample(x, y + 1) - sample(x, y - 1)) * 3;
    const length = Math.hypot(dx, dy, 1);
    normal.set([(dx / length * .5 + .5) * 255, (dy / length * .5 + .5) * 255,
      (1 / length * .5 + .5) * 255, 255], i);
    const value = sample(x, y) * 255;
    depth.set([value, value, value, 255], i);
  }
  return [{ width, height, bytes: normal }, { width, height, bytes: depth }];
}

export function enhanceExistingTexture(device, material, bump = .9, relief = .025) {
  const color = material.diffuseMap;
  if (!color || material.normalMap) return;
  const image = color.getSource();
  if (!image?.width || !image?.height) return;
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  try { ctx.drawImage(image, 0, 0, width, height); }
  catch { return; }
  const [normal, depth] = deriveRelief({ width, height, bytes: new Uint8Array(ctx.getImageData(0, 0, width, height).data.buffer) });
  material.normalMap = texture(device, normal);
  material.heightMap = texture(device, depth);
  material.heightMapChannel = 'r';
  material.bumpiness = bump;
  material.heightMapFactor = relief;
  for (const name of ['normal', 'height']) {
    material[name + 'MapUv'] = material.diffuseMapUv;
    material[name + 'MapTiling'].copy(material.diffuseMapTiling);
    material[name + 'MapOffset'].copy(material.diffuseMapOffset);
    material[name + 'MapRotation'] = material.diffuseMapRotation;
  }
  material.update();
}

export function createReliefLibrary(device, base, soils) {
  const requests = new Map();
  const isSupported = key => presets.has(key) || isPhotoTexture(key) || (Number.isInteger(key) && !!soils[key]);
  return key => {
    if (!isSupported(key)) return;
    if (!requests.has(key)) {
      const load = async () => {
        if (key === stoneTexture || key === woodTexture || soils[key]?.photo || Object.hasOwn(photographedFinishes,key)) {
          const prefix = Object.hasOwn(photographedFinishes,key) ? `photographic/${photographedFinishes[key]}_` : soils[key]?.photo ? `photographic/${soils[key].photo}_` : key === woodTexture ? 'photographic/rough_wood_' : 'stone-wall/';
          const [color, normal, depth, arm] = await Promise.all(['diff','nor_gl','disp','arm'].map(name => pixels(base + 'materials/' + prefix + name + '.jpg')));
          return { color: texture(device, color, true), normal: texture(device, normal), depth: texture(device, depth), arm: texture(device, arm) };
        }
        const color = await pixels(isPhotoTexture(key) ? key : presetTextureUrl(base, key) || base + 'terrain/' + soils[key].tile);
        const [normal, depth] = deriveRelief(color);
        return { color: texture(device, color, true), normal: texture(device, normal), depth: texture(device, depth) };
      };
      requests.set(key, load().catch(error => { requests.delete(key); throw error; }));
    }
    return requests.get(key);
  };
}

export function applyRelief(material, maps, { bump = 1.1, relief = .055, uvScale = 1, roughness = 1 } = {}) {
  material.diffuseMap = maps.color;
  material.normalMap = maps.normal;
  material.heightMap = maps.depth;
  material.heightMapChannel = 'r';
  material.parallaxMode = pc.PARALLAX_OCCLUSION;
  material.heightMapFactor = Math.max(0, Math.min(.2, relief));
  material.bumpiness = Math.max(0, Math.min(2, bump));
  for (const name of ['diffuse', 'normal', 'height']) {
    material[name + 'MapUv'] = 0;
    material[name + 'MapTiling'].set(uvScale, uvScale);
    material[name + 'MapOffset'].set(0, 0);
    material[name + 'MapRotation'] = 0;
  }
  if (maps.arm) {
    material.aoMap = maps.arm;
    material.aoMapChannel = 'r';
    material.aoMapUv = 0;
    material.aoMapOffset.set(0, 0);
    material.aoMapRotation = 0;
    material.aoMapTiling.set(uvScale, uvScale);
    material.glossMap = maps.arm;
    material.glossMapChannel = 'g';
    material.glossMapUv = 0;
    material.glossMapOffset.set(0, 0);
    material.glossMapRotation = 0;
    material.glossMapTiling.set(uvScale, uvScale);
    material.glossInvert = true;
    material.gloss = Math.max(0, Math.min(1, roughness));
  }
  material.update();
}
