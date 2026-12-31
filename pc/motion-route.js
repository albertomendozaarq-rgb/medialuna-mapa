import { characterMotion } from './animated-characters.js?v=20261230-6';
import * as pc from 'playcanvas';
import { createVehicleLights } from './vehicle-lights.js?v=20261230-6';

export const MAX_ROUTE_POINTS = 80;

export function motionKind(record, catalog) {
  const entry = catalog.procedural[record?.type] || catalog.modules[record?.type];
  const category = entry?.category || record?.category;
  if (category === 'vehicles') return 'vehicle';
  if (category === 'people' || category === 'life') return 'person';
  if (category === 'animals') return 'animal';
  return entry && !entry.missing ? 'model' : null;
}

export function initialRoute(record, kind) {
  const { position: [x, , z], rotation, type } = record;
  const heading = ['suv', 'pickup', 'guayin', 'utv', 'tractor'].includes(type) ? -90 : 0;
  const forward = new pc.Quat(...rotation.quaternion).transformVector(
    new pc.Quat().setFromEulerAngles(0, -heading, 0).transformVector(new pc.Vec3(0, 0, 1)));
  const length = Math.hypot(forward.x, forward.z);
  const distance = kind === 'vehicle' || kind === 'model' ? 6 : 3;
  const dx = length > .01 ? distance * forward.x / length : 0;
  const dz = length > .01 ? distance * forward.z / length : distance;
  return {
    points: [[x, z], [+(x + dx).toFixed(3), +(z + dz).toFixed(3)]],
    speed: kind === 'vehicle' ? 12 : kind === 'person' ? 4 : 5,
    smoothing: .7, mode: 'once', heading,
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
  const duration = cycleDistance/speed + stops.reduce((sum,stop)=>sum+stop.duration,0);
  return elapsed => {
    const repeats = path.mode !== 'once';
    const cycle = repeats ? Math.floor(elapsed/duration) : 0;
    const origin = cycle*cycleDistance;
    let time = elapsed-cycle*duration;
    for (const { distance, duration: wait } of stops) {
      const arrival = distance/speed;
      if (time < arrival) break;
      if (time < arrival+wait) return { distance:origin+distance, parked:true, finished:false };
      time -= wait;
    }
    const finished = !repeats && elapsed >= duration;
    return { distance:origin+Math.min(cycleDistance,time*speed), parked:finished, finished };
  };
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
  const schedule = kind === 'vehicle' ? vehicleSchedule(path, route, speed) : null;
  const lights = schedule ? createVehicleLights(entity, heading) : null;
  let distance = 0, elapsed = 0, rolling = 0, finished = false, yaw;
  return {
    get finished() { return finished; },
    step(dt) {
      const previous = distance;
      elapsed += dt;
      const drive = schedule?.(elapsed);
      distance = drive?.distance ?? (path.mode === 'once' ? Math.min(distance + dt * speed, path.length) : distance + dt * speed);
      const pose = routePose(path, distance);
      finished = drive?.finished ?? pose.finished;
      if (lights) lights.powered = !drive.parked;
      characterMotion(entity, !finished && distance !== previous, speed, elapsed);
      const gait = finished || !limbs.length ? 0 : Math.sin(distance / strideScale * (kind === 'person' ? 11 : 8));
      const directionPose = drive?.parked && distance > 0 ? routePose(path, distance - .00001) : pose;
      const gear = schedule ? vehicleGear(path, route, directionPose) : 1;
      const targetYaw = directionPose.yaw + heading + (gear === -1 ? 180 : 0);
      if (yaw === undefined || !dt) yaw = targetYaw;
      else if (!drive?.parked || distance !== previous) {
        const turn = ((targetYaw - yaw) % 360 + 540) % 360 - 180;
        yaw += turn * Math.min(1, dt * 9);
      }
      rolling += (distance - previous) * gear * Math.max(0, Math.cos((targetYaw - yaw) * pc.math.DEG_TO_RAD));
      const visible = initiallyEnabled && isOnTerrain(pose.x, pose.z) && isLayerVisible(record.layer);
      entity.enabled = visible;
      if (!visible) return;
      const ground = heightAt(pose.x, pose.z);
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
