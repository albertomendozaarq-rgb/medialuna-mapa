import { characterMotion, flightAltitude, isFlying } from './animated-characters.js?v=20270101-3';
import * as pc from 'playcanvas';
import { createVehicleLights } from './vehicle-lights.js?v=20270101-9';

export const MAX_ROUTE_POINTS = 80;

export function motionKind(record, catalog) {
  const entry = catalog.procedural[record?.type] || catalog.modules[record?.type];
  const category = entry?.category || record?.category;
  if (category === 'vehicles') return 'vehicle';
  if (category === 'people' || category === 'life') return 'person';
  if (category === 'animals') return 'animal';
  return entry && !entry.missing ? 'model' : null;
}

export function defaultHeading(type) {
  return ['suv', 'pickup', 'guayin', 'utv', 'tractor'].includes(type) ? -90 : 0;
}

export function initialRoute(record, kind) {
  const bird = /^(gallina|gallo|poll|pat[ao]|patito)/.test(record.type);
  const { position: [x, , z], rotation, type } = record;
  const heading = defaultHeading(type);
  const forward = new pc.Quat(...rotation.quaternion).transformVector(
    new pc.Quat().setFromEulerAngles(0, -heading, 0).transformVector(new pc.Vec3(0, 0, 1)));
  const length = Math.hypot(forward.x, forward.z);
  const flying = isFlying(type);
  const distance = flying ? 15 : kind === 'vehicle' || kind === 'model' ? 6 : 3;
  const dx = length > .01 ? distance * forward.x / length : 0;
  const dz = length > .01 ? distance * forward.z / length : distance;
  return {
    points: [[x, z], [+(x + dx).toFixed(3), +(z + dz).toFixed(3)]],
    speed: flying ? (type.startsWith('gavilan') ? 28 : 22) : kind === 'vehicle' ? 12 : kind === 'person' ? 4 : bird ? 2 : 4,
    smoothing: flying ? 1 : .7, mode: flying ? 'loop' : 'once', heading,
  };
}

export function buildMotionPath(route) {
  const points = Array.isArray(route?.points) ? route.points.slice(0, MAX_ROUTE_POINTS)
    .filter(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) : [];
  if (points.length < 2) return null;
  const loop = route.mode === 'loop' && points.length > 2;
  const tension = Number.isFinite(route.smoothing) ? pc.math.clamp(route.smoothing, 0, 1) : .7;
  const nodeDistances = [0];
  const samples = [{ x: points[0][0], z: points[0][1], distance: 0 }];
  const at = i => points[loop ? (i + points.length) % points.length : pc.math.clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - (loop ? 0 : 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const length = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (length < .01) { nodeDistances[i + 1] = samples.at(-1).distance; continue; }
    const next = (i + 1) % points.length;
    const startType = route.nodeTypes?.[i], endType = route.nodeTypes?.[next];
    const smoothing = startType === 'straight' ? 0 : tension;
    const steps = smoothing ? pc.math.clamp(Math.ceil(length / 2), 8, 32) : 1;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const coordinate = axis => {
        const linear = (1 - t) * b[axis] + t * c[axis];
        const delta = c[axis] - b[axis];
        const outgoing = startType === 'corner' ? delta : .5 * (c[axis] - a[axis]);
        const incoming = endType === 'corner' ? delta : .5 * (d[axis] - b[axis]);
        const curved = (2*t3 - 3*t2 + 1)*b[axis] + (t3 - 2*t2 + t)*outgoing +
          (-2*t3 + 3*t2)*c[axis] + (t3 - t2)*incoming;
        return linear + (curved - linear) * smoothing;
      };
      const x = coordinate(0), z = coordinate(1), last = samples.at(-1);
      const delta = Math.hypot(x - last.x, z - last.z);
      if (delta > .0001) samples.push({ x, z, distance: last.distance + delta });
    }
    nodeDistances[i + 1] = samples.at(-1).distance;
  }
  const length = samples.at(-1).distance;
  return length > .01 ? { samples, nodeDistances, length, mode: loop ? 'loop' : route.mode === 'once' ? 'once' : 'return' } : null;
}

function pointAt(path, distance) {
  const { samples } = path;
  let lo = 0, hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].distance < distance) lo = mid;
    else hi = mid;
  }
  const a = samples[lo], b = samples[hi];
  const t = pc.math.clamp((distance - a.distance) / (b.distance - a.distance), 0, 1);
  return { x: pc.math.lerp(a.x, b.x, t), z: pc.math.lerp(a.z, b.z, t) };
}

export function routePose(path, traveled) {
  const { mode, length } = path;
  const phase = mode === 'once' ? Math.min(traveled, length) : traveled % (mode === 'loop' ? length : 2 * length);
  const reverse = phase > length;
  const distance = reverse ? 2 * length - phase : phase;
  const position = pointAt(path, distance);
  const look = Math.min(.4, length * .15);
  const from = pointAt(path, mode === 'loop' ? (distance - look + length) % length : Math.max(0, distance - look));
  const to = pointAt(path, mode === 'loop' ? (distance + look) % length : Math.min(length, distance + look));
  return { ...position, yaw: Math.atan2(to.x - from.x, to.z - from.z) * pc.math.RAD_TO_DEG + (reverse ? 180 : 0),
    distance, reverse, finished: mode === 'once' && traveled >= length };
}

export function vehicleGear(path, route, pose) {
  const nodes = path.nodeDistances;
  const lastSegment = nodes.length - 2;
  const segment = nodes.findIndex((distance, index) => index > 0 &&
    (pose.reverse ? pose.distance <= distance : pose.distance < distance)) - 1;
  return route.reverseSegments?.[segment < 0 ? lastSegment : segment] === true ? -1 : 1;
}

export function vehicleSchedule(path, route, speed) {
  const cycleDistance = path.length * (path.mode === 'return' ? 2 : 1);
  const stops = [];
  for (let index = 0; index < route.points.length; index++) {
    const distance = path.nodeDistances[index];
    const seconds = Number(route.parkingSeconds?.[index]);
    if (!(seconds > 0) || !Number.isFinite(distance)) continue;
    const duration = Math.min(seconds, 600);
    stops.push({ distance, duration });
    if (path.mode === 'return' && distance > 0 && distance < path.length) {
      stops.push({ distance: cycleDistance - distance, duration });
    }
  }
  stops.sort((a,b) => a.distance-b.distance);
  const repeats = path.mode !== 'once';
  if (!repeats) stops.push({ distance: cycleDistance, duration: 0 });
  // La rampa recorre la mitad de lo que recorrería a velocidad de crucero.
  // Sumar esa diferencia al viaje conserva los segundos de espera de cada nodo.
  let previous = 0, delay = 0;
  for (const stop of stops) {
    stop.ramp = Math.min(.8, (stop.distance - previous) / speed);
    delay += stop.ramp / 2;
    stop.arrival = stop.distance / speed + delay;
    delay += stop.duration;
    previous = stop.distance;
  }
  const duration = cycleDistance / speed + delay;
  return elapsed => {
    const cycle = repeats ? Math.floor(elapsed / duration) : 0;
    const origin = cycle * cycleDistance;
    const time = elapsed - cycle * duration;
    for (const stop of stops) {
      const left = stop.arrival - time;
      const distance = origin + stop.distance;
      if (left > 0) {
        const braking = left < stop.ramp;
        const remaining = braking ? left * left / (2 * stop.ramp) : left - stop.ramp / 2;
        return { distance: distance - remaining * speed, parked: false, finished: false, braking };
      }
      if (-left < stop.duration) return { distance, parked: true, finished: false };
    }
    if (!repeats) return { distance: cycleDistance, parked: true, finished: true };
    return { distance: origin + (time - delay) * speed, parked: false, finished: false };
  };
}

// Todo lo que tiene ruta convive con los demás. Algunos autos del catálogo están
// en otra categoría pero en su capa.
export function trafficKind(record, kind) {
  return kind === 'model' && ['autos', 'vehiculos'].includes(record.layer) ? 'vehicle' : kind;
}

// Medio largo y medio ancho (m) vistos desde arriba, con el frente en +Z.
export function footprint(entity, heading, kind, category) {
  const scale = entity.getWorldTransform().getScale().y;
  if (kind === 'person') return { l: pc.math.clamp(.21 * scale, .12, .3), w: pc.math.clamp(.2 * scale, .12, .28) };
  const inverse = new pc.Mat4().setTRS(entity.getPosition(),
    new pc.Quat().mul2(entity.getRotation(), new pc.Quat().setFromEulerAngles(0, -heading, 0)), pc.Vec3.ONE).invert();
  let l = 0, w = 0;
  const point = new pc.Vec3();
  for (const render of entity.findComponents('render')) for (const instance of render.meshInstances) {
    const local = new pc.Mat4().mul2(inverse, instance.node.getWorldTransform());
    const box = instance.mesh.aabb, a = box.getMin(), b = box.getMax();
    for (const x of [a.x, b.x]) for (const y of [a.y, b.y]) for (const z of [a.z, b.z]) {
      local.transformPoint(point.set(x, y, z), point);
      l = Math.max(l, Math.abs(point.z)); w = Math.max(w, Math.abs(point.x));
    }
  }
  // De árboles y lámparas estorba el tronco o el poste, no la copa.
  const slender = ['vegetation', 'plants', 'lighting'].includes(category);
  const [minL, maxL, minW, maxW] = kind === 'vehicle' ? [.6, 4.5, .4, 1.4] : slender ? [.15, .4, .15, .4] :
    kind === 'model' ? [.15, 6, .15, 6] : [.15, 1.4, .1, .5];
  // La caja incluye espejos, defensas y huecos: lo que ocupa de verdad es menos.
  return { l: pc.math.clamp(l * .94, minL, maxL), w: pc.math.clamp(w * .82, minW, maxW) };
}

// Punto de la ruta a `ahead` metros de la posición actual. Fuera del tramo que
// falta por recorrer, y hacia atrás, continúa en línea recta.
export function pathAhead(path, traveled, ahead, out) {
  const { mode, length } = path;
  const phase = mode === 'once' ? Math.min(traveled, length) : traveled % (mode === 'loop' ? length : 2 * length);
  const reverse = phase > length, distance = reverse ? 2 * length - phase : phase;
  const left = mode === 'loop' ? Infinity : reverse ? distance : length - distance;
  const inside = Math.max(0, Math.min(ahead, left)), beyond = ahead - inside;
  let along = distance + (reverse ? -inside : inside);
  if (mode === 'loop') along %= length;
  const point = pointAt(path, along);
  if (beyond) {
    const look = Math.min(.4, length * .15);
    const from = pointAt(path, Math.max(0, along - look)), to = pointAt(path, Math.min(length, along + look));
    const size = (Math.hypot(to.x - from.x, to.z - from.z) || 1) * (reverse ? -1 : 1);
    point.x += (to.x - from.x) / size * beyond; point.z += (to.z - from.z) / size * beyond;
  }
  out.x = point.x; out.z = point.z;
  return out;
}

export function createRoutePlayer(entity, record, kind, heightAt, {
  isOnTerrain = () => true, isLayerVisible = () => true,
} = {}) {
  const route = record.motionRoute, path = buildMotionPath(route);
  if (!path || !entity) return null;
  const speed = pc.math.clamp(Number(route.speed) || 4, .5, 120) / 3.6;
  const heading = Number.isFinite(route.heading) ? route.heading : 0;
  const meshes = entity.findComponents('render').flatMap(render => render.meshInstances);
  const lowest = () => meshes.reduce((min, mesh) => Math.min(min, mesh.aabb.getMin().y), Infinity);
  const groundOffset = () => {
    const bottom = lowest();
    return Number.isFinite(bottom) ? entity.getPosition().y - bottom : 0;
  };
  const base = groundOffset();
  // Las aves en vuelo conservan su altura sobre el terreno y se inclinan al girar.
  const altitude = isFlying(record.type) ? flightAltitude(record, heightAt(record.position[0], record.position[2])) : 0;
  const bank = new pc.Quat();
  let airY, roll = 0;
  const initiallyEnabled = entity.enabled;
  const limbs = entity.find(node => /^gait-[xz]-(positive|negative)(?:-?\d+)?$/.test(node.name)).map(node => ({
    node, rest: node.getLocalRotation().clone(),
    axis: node.name.startsWith('gait-x-') ? pc.Vec3.RIGHT : pc.Vec3.FORWARD,
    sign: node.name.includes('-positive') ? 1 : -1,
  }));
  const useFordWheels = record.type === 'mod:26e79df4e52292d819e689c2';
  const wheels = entity.find(node => (useFordWheels && /^Wheel_[FR][LR]$/.test(node.name)) || /^wheel-n?[xz]-[0-9]+(?:\.[0-9]+)?(?:-\d+)?$/.test(node.name)).map(node => {
    const [, axle = 'x', radius = '0.405'] = node.name.split('-');
    const scale = node.getWorldTransform().getScale().y;
    const axis = axle.endsWith('x') ? new pc.Vec3(1, 0, 0) : new pc.Vec3(0, 0, 1);
    if (axle.startsWith('n')) axis.mulScalar(-1);
    return { node, axis, radius: Math.max(.01, Number(radius) * scale), rest: node.getLocalRotation().clone() };
  });
  const strideScale = Math.max(.05, entity.getWorldTransform().getScale().y);
  const joint = new pc.Quat();
  const mover = trafficKind(record, kind);
  const schedule = mover === 'vehicle' ? vehicleSchedule(path, route, speed) : null;
  const lights = schedule ? createVehicleLights(entity, heading) : null;
  let distance = 0, elapsed = 0, clock = 0, rolling = 0, finished = false, parked = false, reversed = false, yaw;
  let brakeHold = 0;
  // Participante del tráfico (traffic.js): decide su velocidad y cuánto se aparta.
  const agent = {
    kind: mover, half: footprint(entity, heading, mover, record.category), cruise: speed, speed, lateral: 0,
    get still() { return finished || parked; },
    get present() { return entity.enabled; },
    get left() { return path.mode === 'once' ? path.length - distance : Infinity; },
    at: (ahead, out) => pathAhead(path, distance, ahead, out),
  };
  return {
    agent, record, flying: altitude > 0,
    get finished() { return finished; },
    step(dt) {
      const previous = distance;
      clock += dt;
      const pace = agent.speed;
      // Estacionado corre el reloj normal; en marcha, al ritmo del tráfico.
      elapsed += parked ? dt : dt * pace / speed;
      const drive = schedule?.(elapsed);
      distance = drive?.distance ?? (path.mode === 'once' ? Math.min(distance + dt * pace, path.length) : distance + dt * pace);
      const pose = routePose(path, distance);
      finished = drive?.finished ?? pose.finished;
      parked = !!drive?.parked;
      if (pose.reverse !== reversed) agent.lateral *= -1; // dio la vuelta: cambia su derecha
      reversed = pose.reverse;
      if (lights) {
        // Frena por el tráfico (agent.braking) o por llegar a un estacionamiento.
        brakeHold = drive.braking ? .25 : Math.max(0, brakeHold - dt);
        // Una espera, incluso en el último nodo, no apaga el motor.
        const braking = parked || pace < .05 || !!agent.braking || brakeHold > 0;
        lights.update(braking, finished);
      }
      characterMotion(entity, !finished && distance - previous > dt * .08, pace, clock);
      const gait = finished || !limbs.length ? 0 : Math.sin(distance / strideScale * (kind === 'person' ? 11 : 8));
      const directionPose = drive?.parked && distance > 0 ? routePose(path, distance - .00001) : pose;
      const gear = schedule ? vehicleGear(path, route, directionPose) : 1;
      const drift = agent.drift || 0; // al apartarse gira un poco hacia donde va
      const targetYaw = directionPose.yaw - drift + heading + (gear === -1 ? 180 : 0);
      if (yaw === undefined || !dt) yaw = targetYaw;
      else if (!drive?.parked || distance !== previous) {
        const turn = ((targetYaw - yaw) % 360 + 540) % 360 - 180;
        const step = turn * Math.min(1, dt * (altitude ? 2.5 : 9));
        yaw += step;
        if (altitude) roll += (pc.math.clamp(-step / dt * .55, -38, 38) - roll) * Math.min(1, dt * 2.5);
      }
      rolling += (distance - previous) * gear * Math.max(0, Math.cos((targetYaw - yaw) * pc.math.DEG_TO_RAD));
      const visible = initiallyEnabled && isOnTerrain(pose.x, pose.z) && isLayerVisible(record.layer);
      entity.enabled = visible;
      if (!visible) return;
      if (agent.lateral) {
        const facing = pose.yaw * pc.math.DEG_TO_RAD;
        pose.x -= Math.cos(facing) * agent.lateral;
        pose.z += Math.sin(facing) * agent.lateral;
      }
      const ground = heightAt(pose.x, pose.z);
      if (altitude) {
        // Suaviza lomas y barrancos: no copia cada desnivel del suelo.
        airY = airY === undefined || !dt ? ground + altitude : Math.max(ground + 2, airY + (ground + altitude - airY) * Math.min(1, dt * .8));
        entity.setLocalPosition(pose.x, airY, pose.z);
        entity.setLocalRotation(joint.setFromEulerAngles(0, yaw, 0).mul(bank.setFromEulerAngles(0, 0, roll)));
        return;
      }
      entity.setLocalPosition(pose.x, ground + base, pose.z);
      entity.setLocalEulerAngles(0, yaw, 0);
      for (const limb of limbs) {
        const amplitude = kind === 'person' ? 23 : 19;
        joint.setFromAxisAngle(limb.axis, gait * limb.sign * amplitude);
        limb.node.setLocalRotation(joint.mul2(limb.rest, joint));
      }
      for (const wheel of wheels) {
        const angle = (rolling / wheel.radius * pc.math.RAD_TO_DEG) % 360;
        joint.setFromAxisAngle(wheel.axis, angle);
        wheel.node.setLocalRotation(joint.mul2(wheel.rest, joint));
      }
      if (limbs.length) entity.setLocalPosition(pose.x, ground + groundOffset(), pose.z);
    },
    // Vuelve al inicio de la ruta, también si ya la había terminado.
    restart() {
      distance = elapsed = rolling = roll = brakeHold = 0;
      finished = parked = reversed = false;
      yaw = airY = undefined;
      this.step(0);
    },
    reset() {
      characterMotion(entity,false);
      lights?.destroy();
      entity.enabled = initiallyEnabled && isLayerVisible(record.layer) &&
        isOnTerrain(record.position[0], record.position[2]);
      entity.setLocalPosition(...record.position);
      entity.setLocalRotation(new pc.Quat(...record.rotation.quaternion));
      for (const joint of [...limbs, ...wheels]) joint.node.setLocalRotation(joint.rest);
    },
  };
}
