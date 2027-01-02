import { upgradeFloraCatalog } from './flora.js?v=20270101-2';
import { upgradeCharacterCatalog } from './animated-characters.js?v=20270101-20';
export function moduleUrl(type, entry, modbase) {
  return modbase && !entry.dynamic && !entry.bundled ? modbase + type.slice(4) + '.glb' : entry.server;
}

export function thumbnailFile(type, entry) {
  return entry.sha256 ? `${encodeURIComponent(type.replace(':', '-'))}-${entry.sha256.slice(0, 12)}.webp` : null;
}

export async function loadCatalog(worldBase) {
  const response = await fetch(worldBase + 'catalog.json');
  if (!response.ok) throw new Error(`Catálogo: ${response.status}`);
  const catalog = await response.json();
  try {
    const fixtures = await fetch('./fixtures/catalog.json');
    if (fixtures.ok) Object.assign(catalog.procedural, await fixtures.json());
  } catch (error) { console.warn('Catálogo de luminarias:', error); }
  try {
    const rural = await fetch('./ranch-buildings/catalog.json');
    if (rural.ok) Object.assign(catalog.procedural, await rural.json());
  } catch (error) { console.warn('Catálogo de arquitectura rural:', error); }
  const ranchResponse = await fetch(worldBase + 'catalog-rancho.json');
  if (!ranchResponse.ok) throw new Error(`Catálogo de rancho: ${ranchResponse.status}`);
  const ranch = await ranchResponse.json();
  Object.assign(catalog.procedural, ranch.procedural);
  Object.assign(catalog.modules, ranch.modules);
  try {
    const remote = await fetch('../api/save.php?modules=1', { cache: 'no-store' });
    const manifest = remote.ok ? await remote.json() : null;
    for (const record of Array.isArray(manifest?.modules) ? manifest.modules : []) {
      if (!/^mod:[a-z0-9_-]{1,80}$/.test(record.id) || !(record.height > 0)) continue;
      const baked = catalog.modules[record.id];
      if (baked?.bundled) continue;
      if (baked && !baked.missing) {
        if (record.folder) baked.folder = record.folder;
        if (record.layer) baked.layer = record.layer;
        continue;
      }
      catalog.modules[record.id] = moduleEntry(record);
    }
  } catch (error) {
    console.warn('Catálogo de módulos del servidor:', error);
  }
  for (const [type, reason] of Object.entries(ranch.retired)) {
    const entry = catalog.modules[type];
    if (entry) Object.assign(entry, { hidden: true, retiredReason: reason });
  }
  upgradeCharacterCatalog(catalog);
  upgradeFloraCatalog(catalog);
  return catalog;
}

export function moduleEntry(record) {
  return {
    name: record.name, category: record.category, heightM: record.height,
    yawDeg: record.yaw || 0, bytes: record.bytes, dynamic: true,
    folder: record.folder, layer: record.layer,
    thumbnail: record.thumbnail === true ? '../api/save.php?thumbnail=' + encodeURIComponent(record.id) : null,
    server: '../api/save.php?module=' + encodeURIComponent(record.id),
  };
}

export function modelBounds(model) {
  let bounds;
  for (const render of model.findComponents('render')) {
    if (!render.entity.enabled) continue;
    for (const mesh of render.meshInstances) {
      if (bounds) bounds.add(mesh.aabb);
      else bounds = mesh.aabb.clone();
    }
  }
  return bounds;
}
