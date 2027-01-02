// Modelos subidos que ahora se dibujan con uno de la galería. Conservan lugar, giro y ruta, y
// toman su medida real (escala 1): los anteriores estaban colocados con tamaños dispares.
const replaced = {
  'mod:8483d2dc73446687032030a2': { type: 'jetta-clasico' },
  // Versiones anteriores del arco: su espalda daba al patio, por eso el nuevo entra con media vuelta.
  'mod:022c14ececbd1a897ead3d81': { type: 'arco-ojos-de-buho', turn: true },
  'mod:132297a9adfdf7f95970b06c': { type: 'arco-ojos-de-buho', turn: true },
  'mod:14a919c076d2b03e0121a37d': { type: 'arco-ojos-de-buho', turn: true },
  // Acceso principal anterior: estaba hundido unos 25 cm.
  'mod:1ff0c7adae95a98eaeb5ff21': { type: 'acceso-principal', lift: .25 },
  'mod:7e742701e48ccf5b4e69cdd1': { type: 'acceso-principal' },
};
// Media vuelta sobre el eje vertical.
function turnAround(rotation) {
  const [x, y, z, w] = rotation.quaternion, [a, b, c] = rotation.euler;
  rotation.quaternion = [-z, w, x, -y]; rotation.euler = [a, b > 0 ? b - Math.PI : b + Math.PI, c];
}
// Escalas con que entraron los primeros Jettas antes de igualarlos, por si ya se guardaron.
const uneven = new Set([.96532, 1.21149, 1.18319, 1.34191]);
export function replaceOldModels(objects, catalog) {
  for (const object of objects) {
    const change = replaced[object.type], type = change?.type, entry = type && catalog.procedural[type];
    if (entry) {
      object.type = type;
      if (change.turn) turnAround(object.rotation);
      if (change.lift) object.position[1] += change.lift;
      object.scale = [1, 1, 1];
      object.layer ||= entry.layer; object.category = entry.category;
      object.procedural = { seed: object.legacyId ?? 1, variant: 0 };
      delete object.surfaces;
    } else if (object.type === 'jetta-clasico' && uneven.has(object.scale[0])) object.scale = [1, 1, 1];
  }
  return objects;
}
