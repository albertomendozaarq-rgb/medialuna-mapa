// Simula recorridos sin gráficos y cuenta traslapes con y sin traffic.js.
//   node tools/traffic/simulate.mjs [rutas.json]   ([{id,kind,half,motionRoute}])
import { registerHooks } from 'node:module';
import fs from 'node:fs';
registerHooks({ resolve: (name, context, next) => next(name === 'playcanvas' ? new URL('../../pc/vendor/playcanvas.min.mjs', import.meta.url).href : name, context) });
const { buildMotionPath, pathAhead, routePose } = await import('../../pc/motion-route.js');
const { createTraffic } = await import(process.env.TRAFICO || '../../pc/traffic.js');

const car = { l: 2.5, w: 1 }, person = { l: .25, w: .25 };
const go = (kind, points, speed, extra = {}) => ({ kind, half: kind === 'vehicle' ? car : person, motionRoute: { points, speed, smoothing: .7, mode: 'once', ...extra } });
const scenes = {
  'auto rápido alcanza a uno lento': [go('vehicle', [[0, 0], [90, 0]], 8), go('vehicle', [[-15, 0], [90, 0]], 25)],
  'rutas que se juntan y separan': [go('vehicle', [[0, -20], [25, 0], [60, 0], [90, -25]], 10), go('vehicle', [[0, 20], [25, 0], [60, 0], [90, 25]], 20)],
  'cruce en ángulo recto': [go('vehicle', [[-30, 0], [30, 0]], 15), go('vehicle', [[0, -30], [0, 30]], 15)],
  'auto y persona en cruce': [go('vehicle', [[-30, 0], [30, 0]], 15), go('person', [[0, -9], [0, 9]], 4)],
  'auto y animal en cruce': [go('vehicle', [[-30, 0], [30, 0]], 18), { ...go('animal', [[0, -9], [0, 9]], 5.4), half: { l: 1.1, w: .4 } }],
  'auto y animal de frente': [go('vehicle', [[-30, 0], [30, 0]], 12), { ...go('animal', [[15, 0], [-20, 0]], 4), half: { l: 1.1, w: .4 } }],
  'dos autos de frente': [go('vehicle', [[-40, 0], [40, 0]], 15), go('vehicle', [[40, 0], [-40, 0]], 15)],
  'dos personas de frente': [go('person', [[-8, 0], [8, 0]], 4), go('person', [[8, 0], [-8, 0]], 4)],
  'auto y persona de frente': [go('vehicle', [[-30, 0], [30, 0]], 12), go('person', [[15, 0], [-20, 0]], 4)],
  'auto detenido en el camino': [go('vehicle', [[-5, 0], [0, 0]], 12), go('vehicle', [[-40, 0], [40, 0]], 15)],
  'cuatro autos en un cruce': [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, z]) => go('vehicle', [[x * 30 + z * 2, z * 30 - x * 2], [-x * 30 + z * 2, -z * 30 - x * 2]], 15)),
  'fila de seis personas': Array.from({ length: 6 }, (_, i) => go('person', [[-i * .9, 0], [40, 0]], 3 + i)),
  'ida y vuelta en la misma vereda': Array.from({ length: 5 }, (_, i) => go('person', [[i * 5, 0], [30, 0], [40, 10]], 3 + i * .5, { mode: 'return' })),
};
if (process.argv[2]) scenes['rutas del archivo'] = JSON.parse(fs.readFileSync(process.argv[2]));

const corners = ({ x, z, yaw, half }) => {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + s * half.l * a + c * half.w * b, z + c * half.l * a - s * half.w * b]);
};
const overlap = (a, b) => {
  const A = corners(a), B = corners(b);
  return [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].every(angle => {
    const dot = ([x, z]) => x * Math.sin(angle) + z * Math.cos(angle), p = A.map(dot), q = B.map(dot);
    return Math.max(...p) > Math.min(...q) + .02 && Math.max(...q) > Math.min(...p) + .02;
  });
};

function run(actors, useTraffic) {
  const agents = actors.map(actor => {
    const path = buildMotionPath(actor.motionRoute), cruise = actor.motionRoute.speed / 3.6;
    return { kind: actor.kind, half: actor.half.l > 1 ? { l: actor.half.l * .94, w: actor.half.w * .82 } : { l: actor.half.l * .85, w: actor.half.w * .8 }, // como footprint()
      cruise, speed: cruise, lateral: 0, path, traveled: 0, present: true,
      get still() { return path.mode === 'once' && this.traveled >= path.length; },
      get left() { return path.mode === 'once' ? path.length - this.traveled : Infinity; },
      at(s, out) { return pathAhead(path, this.traveled, s, out); } };
  });
  const traffic = useTraffic && createTraffic(agents);
  const ideal = Math.max(...agents.map(a => a.path.length * (a.path.mode === 'once' ? 1 : 4) / a.cruise));
  let seconds = 0, touching = 0, forced = 0, longest = 0; const standing = agents.map(() => 0), who = new Set();
  const dt = 1 / 30;
  // Vaivenes: cambios de sentido del desvío (>8 cm), de la velocidad (>15 %) y del giro (>6°).
  const swings = [0, 0, 0], tracks = agents.map(() => [.08, .15, 6].map(size => ({ size, at: 0, way: 0 })));
  const follow = (i, k, value) => {
    const t = tracks[i][k], d = value - t.at;
    if (Math.sign(d) === t.way) t.at = value;
    else if (Math.abs(d) > t.size) { if (t.way) swings[k]++; t.way = Math.sign(d); t.at = value; }
  };
  for (; seconds < ideal * 2 + 60; seconds += dt) {
    traffic?.update?.(dt);
    const poses = agents.map(agent => {
      const before = routePose(agent.path, agent.traveled).reverse;
      if (!agent.still) agent.traveled += agent.speed * dt;
      const pose = routePose(agent.path, agent.traveled), yaw = pose.yaw * Math.PI / 180;
      if (pose.reverse !== before) agent.lateral *= -1;
      return { x: pose.x - Math.cos(yaw) * agent.lateral, z: pose.z + Math.sin(yaw) * agent.lateral, yaw, half: agent.half };
    });
    agents.forEach((agent, i) => {
      const moved = agent.speed * dt, raw = agent.drift ?? (moved > .0001 ? Math.atan2(agent.lateral - (agent.last || 0), moved) * 57.3 : 0);
      agent.last = agent.lateral; agent.turn = (agent.turn || 0) + (raw - (agent.turn || 0)) * Math.min(1, dt * 9);
      if (useTraffic) { follow(i, 0, agent.lateral); follow(i, 1, agent.speed / agent.cruise); follow(i, 2, agent.turn); } standing[i] = agent.still || traffic?.resting?.(agent) || agent.speed > .05 ? 0 : standing[i] + dt; longest = Math.max(longest, standing[i]); });
    let hit = false;
    for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) if (!(agents[i].still && agents[j].still) && overlap(poses[i], poses[j])) { hit = true; who.add(`${actors[i].id ?? i}-${actors[j].id ?? j}`); }
    if (hit) { touching += dt; if (process.env.DETALLE && useTraffic) console.log(seconds.toFixed(1), poses.map((p, i) => `${i}:${p.x.toFixed(1)},${p.z.toFixed(1)},${(p.yaw * 57.3).toFixed(0)},v${agents[i].speed.toFixed(1)},l${agents[i].lateral.toFixed(1)}`).join(' ')); }
    forced = traffic?.forced || 0;
    if (agents.every(a => a.still || traffic?.resting?.(a))) break;
  }
  return { touching, seconds, ideal, longest, forced, swings, done: agents.every(a => a.still || traffic?.resting?.(a) || a.path.mode !== 'once'), who: [...who].join(' ') };
}
let failed = 0;
for (const [name, actors] of Object.entries(scenes)) {
  const before = run(actors, false), after = run(actors, true);
  const priority = actors.some(a => a.kind === 'person' || a.kind === 'animal') && actors.some(a => a.kind === 'vehicle');
  const ok = after.done && (priority ? after.touching === 0 : after.touching <= before.touching * .25);
  if (!ok) failed++;
  console.log(`${ok ? 'bien ' : 'MAL  '} ${name}: traslape ${before.touching.toFixed(1)} s → ${after.touching.toFixed(1)} s · dura ${before.seconds.toFixed(0)} → ${after.seconds.toFixed(0)} s · espera máx ${after.longest.toFixed(1)} s · vaivenes lado/velocidad/giro ${after.swings.join('/')} · a la fuerza ${after.forced}${after.done ? '' : ' · NO TERMINA'} ${after.who}`);
}
process.exitCode = failed ? 1 : 0;
