import * as pc from 'playcanvas';

const rigs = new WeakMap();

// Conservar las posiciones originales: ni el giro de la llanta ni la
// suspensión del fotograma anterior deben cambiar los puntos de apoyo.
export function vehicleWheels(entity, type) {
  if (rigs.has(entity)) return rigs.get(entity);
  const ford = type === 'mod:26e79df4e52292d819e689c2';
  const wheels = entity.find(node => (ford && /^Wheel_[FR][LR]$/.test(node.name)) ||
    /^wheel-n?[xz]-[0-9]+(?:\.[0-9]+)?(?:-\d+)?$/.test(node.name)).map(node => {
    const [, axle = 'x', radius = '0.405'] = node.name.split('-');
    const axis = axle.endsWith('x') ? new pc.Vec3(1, 0, 0) : new pc.Vec3(0, 0, 1);
    if (axle.startsWith('n')) axis.mulScalar(-1);
    // El radio del nombre ya está en unidades del padre. La escala del nodo
    // contiene además la descompresión de los vértices del GLB.
    return { node, axis, scaleNode: ford ? node : node.parent, size: Number(radius), rest: node.getLocalRotation().clone(),
      origin: node.getLocalPosition().clone(), contact: new pc.Vec3() };
  });
  rigs.set(entity, wheels);
  return wheels;
}

// El llamador coloca el vehículo con su orientación de ruta, sin inclinación.
export function groundVehicle(entity, wheels, heightAt) {
  if (wheels.length < 4) return;
  let x = 0, z = 0, y = 0;
  for (const wheel of wheels) {
    wheel.node.setLocalPosition(wheel.origin);
    wheel.radius = Math.max(.01, wheel.size * wheel.scaleNode.getWorldTransform().getScale().y);
    const p = wheel.contact.copy(wheel.node.getPosition());
    p.y = heightAt(p.x, p.z);
    x += p.x; y += p.y; z += p.z;
  }
  x /= wheels.length; y /= wheels.length; z /= wheels.length;

  // Plano de mínimos cuadrados sobre los apoyos reales, también para
  // ejes de distinto ancho o ruedas de distinto radio como las del tractor.
  let xx = 0, zz = 0, xz = 0, xy = 0, zy = 0;
  for (const { contact: p } of wheels) {
    const dx = p.x - x, dz = p.z - z;
    xx += dx * dx; zz += dz * dz; xz += dx * dz;
    xy += dx * (p.y - y); zy += dz * (p.y - y);
  }
  const det = xx * zz - xz * xz;
  if (det < 1e-9) return;
  const up = new pc.Vec3((xz * zy - zz * xy) / det, 1, (xz * xy - xx * zy) / det).normalize();
  const tilt = new pc.Quat().setFromDirections(entity.up, up);
  entity.setRotation(tilt.mul(entity.getRotation()));

  // Tras inclinar el chasis cambia la proyección de cada punto de contacto.
  // La altura media mueve el chasis; el resto lo absorbe cada rueda.
  let rise = 0;
  for (const wheel of wheels) {
    const p = wheel.contact.copy(wheel.node.getPosition()).addScaled(up, -wheel.radius);
    wheel.delta = heightAt(p.x, p.z) - p.y;
    rise += wheel.delta;
  }
  rise /= wheels.length;
  const pos = entity.getPosition();
  entity.setPosition(pos.x, pos.y + rise, pos.z);
  for (const wheel of wheels) {
    const p = wheel.node.getPosition();
    wheel.node.setPosition(p.x, p.y + wheel.delta - rise, p.z);
  }
}
