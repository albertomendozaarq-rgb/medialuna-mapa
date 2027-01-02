import * as pc from 'playcanvas';

// puente.glb, malla «Duela de encino», metros locales desde el centro.
// Cada par es [borde exterior, cara superior]. Cubrimos las juntas de 9 mm
// hasta la mitad del hueco, sin incluir postes ni barandales.
const deck = [
  [.2963, .4670], [.59275, .4617], [.88905, .4508], [1.1854, .4346],
  [1.4818, .4132], [1.77815, .3864], [2.07, .3543],
];
const halfWidth = 1.2;

export function createBridgeFloor(visible) {
  const bridges = new Map();
  function set(record, matrix) {
    const inverse = matrix.clone().invert();
    const vertical = inverse.transformVector(pc.Vec3.UP);
    const bounds = new pc.BoundingBox();
    bounds.setFromTransformedAabb(new pc.BoundingBox(
      new pc.Vec3(0, .41, 0), new pc.Vec3(2.071, .06, halfWidth + .001)), matrix);
    // El eje longitudinal del tablero es X local, también al girar el puente.
    const axis = matrix.transformVector(pc.Vec3.RIGHT);
    const across = matrix.transformVector(new pc.Vec3(0, 0, 1));
    const scale = Math.hypot(axis.x, axis.z);
    const lane = { x: bounds.center.x, z: bounds.center.z,
      dx: axis.x / scale, dz: axis.z / scale,
      length: 2.07 * scale, width: halfWidth * Math.hypot(across.x, across.z) };
    bridges.set(record.id, { record, inverse, vertical, bounds, lane });
  }

  // Intersección de una vertical del mundo con cada plano del tablero.
  // La transformación inversa incluye inclinación y escala no uniforme.
  const point = new pc.Vec3();
  function at(x, z, ground) {
    let top = ground;
    for (const { record, inverse, vertical, bounds } of bridges.values()) {
      if (Math.abs(x - bounds.center.x) > bounds.halfExtents.x ||
          Math.abs(z - bounds.center.z) > bounds.halfExtents.z ||
          !visible(record.layer) || Math.abs(vertical.y) < 1e-7) continue;
      inverse.transformPoint(point.set(x, bounds.center.y, z), point);
      let inner = 0;
      for (const [outer, height] of deck) {
        const dy = (height - point.y) / vertical.y;
        const along = Math.abs(point.x + vertical.x * dy);
        if (along >= inner && along <= outer && Math.abs(point.z + vertical.z * dy) <= halfWidth) {
          top = Math.max(top, bounds.center.y + dy);
        }
        inner = outer;
      }
    }
    return top;
  }
  function lanes() {
    const result = [];
    for (const { record, lane } of bridges.values()) {
      if (lane.length > 0 && visible(record.layer)) result.push(lane);
    }
    return result;
  }
  return { set, remove: id => bridges.delete(id), at, lanes };
}
