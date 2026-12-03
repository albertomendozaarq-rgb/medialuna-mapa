export function moduleUrl(type, entry, modbase) {
  return modbase && !entry.dynamic ? modbase + type.slice(4) + '.glb' : entry.server;
}

export function thumbnailFile(type, entry) {
  return entry.sha256 ? `${encodeURIComponent(type.replace(':', '-'))}-${entry.sha256.slice(0, 12)}.webp` : null;
}

export async function loadCatalog(worldBase) {
  const response = await fetch(worldBase + 'catalog.json');
  if (!response.ok) throw new Error(`Catálogo: ${response.status}`);
  const catalog = await response.json();
  try {
    const remote = await fetch('../api/save.php?modules=1', { cache: 'no-store' });
    if (!remote.ok) return catalog;
    const manifest = await remote.json();
    if (!Array.isArray(manifest.modules)) return catalog;
    for (const record of manifest.modules) {
      if (!/^mod:[a-z0-9_-]{1,80}$/.test(record.id) || !(record.height > 0)) continue;
      if (catalog.modules[record.id] && !catalog.modules[record.id].missing) continue;
      catalog.modules[record.id] = moduleEntry(record);
    }
  } catch (error) {
    console.warn('Catálogo de módulos del servidor:', error);
  }
  return catalog;
}

export function moduleEntry(record) {
  return {
    name: record.name, category: record.category, heightM: record.height,
    yawDeg: record.yaw || 0, bytes: record.bytes, dynamic: true,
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
