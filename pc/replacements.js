// Modelos subidos que ahora se dibujan con uno de la galería. Conservan lugar, giro, ruta y
// tamaño visible (height = alto con que se normalizaba el anterior, a escala 1).
const replaced = {
  'mod:8483d2dc73446687032030a2': { type: 'jetta-clasico', height: 3 },
};
export function replaceOldModels(objects, catalog) {
  for (const object of objects) {
    const swap = replaced[object.type], entry = swap && catalog.procedural[swap.type];
    if (!entry) continue;
    const ratio = swap.height / entry.heightM;
    object.type = swap.type;
    object.scale = object.scale.map(value => +(value * ratio).toFixed(5));
    object.layer ||= entry.layer; object.category = entry.category;
    object.procedural = { seed: object.legacyId ?? 1, variant: 0 };
    delete object.surfaces;
  }
  return objects;
}
