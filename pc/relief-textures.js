import * as pc from 'playcanvas';

export const stoneTexture = 'piedra-rancho';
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
    mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, anisotropy: 4,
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
  const isSupported = key => key === stoneTexture || isPhotoTexture(key) || (Number.isInteger(key) && !!soils[key]);
  return key => {
    if (!isSupported(key)) return;
    if (!requests.has(key)) {
      const load = async () => {
        if (key === stoneTexture) {
          const directory = base + 'materials/stone-wall/';
          const [color, normal, depth, arm] = await Promise.all(['diff','nor_gl','disp','arm'].map(name => pixels(directory + name + '.jpg')));
          return { color: texture(device, color, true), normal: texture(device, normal), depth: texture(device, depth), arm: texture(device, arm) };
        }
        const color = await pixels(isPhotoTexture(key) ? key : base + 'terrain/' + soils[key].tile);
        const [normal, depth] = deriveRelief(color);
        return { color: texture(device, color, true), normal: texture(device, normal), depth: texture(device, depth) };
      };
      requests.set(key, load().catch(error => { requests.delete(key); throw error; }));
    }
    return requests.get(key);
  };
}

export function applyRelief(material, maps, { bump = 1.1, relief = .055, uvScale = 1 } = {}) {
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
  }
  material.update();
}
