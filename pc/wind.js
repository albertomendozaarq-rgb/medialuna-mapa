import * as pc from 'playcanvas';
import { setFloraWind } from './flora.js?v=20270101-2';

export const DEFAULT_WIND = 12;
export const MAX_WIND = 60;

// Sólo queda aquí lo que no es una planta de la galería: las flores de la jarra. El resto de la
// vegetación se mueve en la tarjeta gráfica con la base fija (ver flora.js).
const profiles = {
  jarraFlores: { degrees: 9, flowers: true },
};

const isWindNode = node => /^wind-(?:crown|pivot|flex)(?:-|$)/i.test(node.name);

export function windPart(type, entry, variant, entity, local, inverse) {
  const profile = profiles[type];
  let node = entity;
  while (node && node !== variant) {
    if (isWindNode(node)) {
      const pivot = new pc.Mat4().mul2(inverse, node.getWorldTransform()).getTranslation();
      return { pivot, degrees: profile?.degrees ?? 7 };
    }
    node = node.parent;
  }
  if (!profile) return null;
  if (profile.canopy && !/hojas|leaf|crown|frond|palma/i.test(entity.name)) return null;
  if (profile.flowers && local.getTranslation().y < .6) return null;
  return { pivot: new pc.Vec3(0, profile.flowers ? .52 : entry.heightM * (profile.canopy || 0), 0), degrees: profile.degrees };
}

export function createWind(app, settings, requestFrame = () => { app.renderNextFrame = true; }) {
  const parts = new Set();
  const nodes = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let speed = DEFAULT_WIND, time = 0, elapsed = 0, floraTime = 0;
  const rotation = new pc.Mat4(), result = new pc.Mat4(), shift = new pc.Vec3(), axis = new pc.Vec3(0, 0, 1);

  function bendAt(pivot, degrees, strength) {
    const phase = time * (1.4 + strength * 2.2) - pivot.x * .085 + pivot.z * .029;
    return -degrees * strength * (.45 + .35 * Math.sin(phase) + .20 * Math.sin(phase * 1.71));
  }
  const inverse = new pc.Quat(), tilt = new pc.Quat(), localAxis = new pc.Vec3();

  function draw() {
    const strength = reduced.matches ? 0 : speed / MAX_WIND;
    setFloraWind(app.graphicsDevice, strength, floraTime);
    for (const part of parts) {
      const { buffer, data, rest, pivots, degrees } = part;
      for (let index = 0; index < rest.length; index++) {
        const pivot = pivots[index];
        rotation.setFromAxisAngle(axis, bendAt(pivot, degrees, strength));
        rotation.transformPoint(pivot, shift);
        rotation.data[12] = pivot.x - shift.x;
        rotation.data[13] = pivot.y - shift.y;
        data.set(result.mul2(rotation, rest[index]).data, index * 16);
      }
      buffer.setData(data.buffer);
    }
    for (const [node, rest] of nodes) {
      if (!node.enabled && strength) continue;
      inverse.copy(node.parent.getRotation()).invert().transformVector(axis, localAxis);
      tilt.setFromAxisAngle(localAxis, bendAt(node.getPosition(), 7, strength));
      node.setLocalRotation(tilt.mul(rest));
    }
    requestFrame();
  }

  function setSpeed(value) {
    speed = Number.isFinite(value) ? Math.max(0, Math.min(MAX_WIND, value)) : DEFAULT_WIND;
    draw();
  }

  setSpeed(settings?.speed);
  app.on('update', dt => {
    if (!speed || reduced.matches || document.hidden || app.ambientPaused) return;
    time += dt;
    floraTime += dt * (1 + 1.6 * speed / MAX_WIND);
    elapsed += dt;
    if (elapsed < .05) return;
    elapsed %= .05;
    draw();
  });
  reduced.addEventListener('change', draw);
  app.once('destroy', () => reduced.removeEventListener('change', draw));
  return {
    parts, setSpeed,
    addModel(model) {
      const targets = model.find(node => {
        if (!isWindNode(node)) return false;
        for (let parent = node.parent; parent; parent = parent.parent) if (isWindNode(parent)) return false;
        return true;
      });
      for (const target of targets) nodes.set(target, target.getLocalRotation().clone());
      model.once('destroy', () => targets.forEach(target => nodes.delete(target)));
      return targets.length > 0;
    },
    get speed() { return speed; },
    serialize: () => ({ direction: 'west-to-east', speed }),
  };
}
