// Modelos subidos que ahora se dibujan con uno de la galería. Conservan lugar, giro y ruta, y
// toman su medida real (escala 1): los anteriores estaban colocados con tamaños dispares.
const replaced = { 'mod:8483d2dc73446687032030a2': 'jetta-clasico' };
// Escalas con que entraron los primeros Jettas antes de igualarlos, por si ya se guardaron.
const uneven = new Set([.96532, 1.21149, 1.18319, 1.34191]);
export function replaceOldModels(objects, catalog) {
  for (const object of objects) {
    const type = replaced[object.type], entry = type && catalog.procedural[type];
    if (entry) {
      object.type = type;
      object.scale = [1, 1, 1];
      object.layer ||= entry.layer; object.category = entry.category;
      object.procedural = { seed: object.legacyId ?? 1, variant: 0 };
      delete object.surfaces;
    } else if (object.type === 'jetta-clasico' && uneven.has(object.scale[0])) object.scale = [1, 1, 1];
  }
  return objects;
}
