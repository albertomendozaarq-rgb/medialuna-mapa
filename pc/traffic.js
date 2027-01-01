// Media Luna · convivencia entre recorridos
// ------------------------------------------------------------------------
// Cada vehículo o personaje con ruta mira lo que tiene por delante y ajusta
// su velocidad. Las rutas trazadas no se modifican.
//   · Mismo sentido: el de atrás frena y sigue al de adelante con un margen.
//   · Cruce libre: el vehículo cede a personas y animales; entre iguales decide la llegada.
//   · De frente: ambos se recorren un poco a su derecha y vuelven a su ruta.
//   · Detenido en el camino (estacionado o al final de su ruta): se rodea.
// Sin nadie cerca, cada uno recupera su velocidad. No depende del motor 3D.
//
// Un participante expone: kind, half {l, w}, cruise (m/s), present, still
// (estacionado o terminado), left (metros que faltan para terminar; Infinity si
// repite) y at(s, out) = punto de su ruta a s metros por
// delante (s < 0, hacia atrás). Aquí se le asignan speed y lateral (metros a
// la derecha de su ruta).
const TICK = .05;
const isCar = agent => agent.kind === 'vehicle' || agent.half.l > 1; // o algo de ese tamaño
const standoff = (a, b) => isCar(a) && isCar(b) ? 1.5 : isCar(a) || isCar(b) ? 1.1 : .5;
const sideGap = (a, b) => isCar(a) && isCar(b) ? .5 : isCar(a) || isCar(b) ? .4 : .15;
const braking = agent => Math.max(2.5, agent.cruise * .9);

export function createTraffic(agents, obstacles = []) {
  const pairs = new Map();
  const state = agents.map(agent => {
    agent.speed = agent.cruise;
    agent.lateral = 0;
    return { agent, stuck: 0, ghost: 0, samples: [], n: 0, limit: Infinity, stop: Infinity, blocker: null, shift: 0, goal: 0, min: 0, max: 0, blocks: [], resting: false };
  });
  let pending = TICK, crossings = [];
  const stopped = s => s.agent.still || s.resting;

  function sample(s) {
    const { agent, samples } = s, { l, w } = agent.half;
    const v = Math.max(agent.cruise, .5);
    s.reach = stopped(s) ? 0 : Math.min(38, Math.max(l + 3, v * v / (2 * braking(agent)) + v * 1.6 + 2));
    const total = 2 * l + s.reach, step = Math.max(Math.min(.35, w), total / 64);
    s.n = Math.ceil(total / step) + 1;
    for (let i = 0; i < s.n; i++) {
      const point = samples[i] ||= { x: 0, z: 0, s: 0, dx: 0, dz: 0 };
      point.s = Math.min(l + s.reach, -l + i * step);
      agent.at(point.s, point);
    }
    for (let i = 0; i < s.n; i++) {
      const a = samples[Math.max(0, i - 1)], b = samples[Math.min(s.n - 1, i + 1)], p = samples[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      p.dx = (b.x - a.x) / length; p.dz = (b.z - a.z) / length;
      p.ax = p.x - p.dz * agent.lateral; p.az = p.z + p.dx * agent.lateral; // con su desvío actual
    }
    s.center = agent.at(0, s.center || { x: 0, z: 0 });
    const facing = samples[Math.min(s.n - 1, Math.round(l / step))];
    s.body = { dx: facing.dx, dz: facing.dz, x: s.center.x - facing.dz * agent.lateral, z: s.center.z + facing.dx * agent.lateral };
  }

  // gap: metros libres; lead: velocidad de quien va delante.
  function restrain(s, blocker, gap, lead = 0) {
    const room = gap - .3 * Math.max(0, s.agent.speed - lead);
    const speed = room > 0 ? Math.sqrt(lead * lead + 1.2 * braking(s.agent) * room) : lead * Math.max(0, 1 + gap);
    if (speed < s.limit) { s.limit = speed; s.blocker = blocker; }
  }

  // Punto de la ruta de s más cercano a (x, z) y a cuánto queda de él a su
  // derecha (+) o izquierda (−).
  function project(s, x, z) {
    let best = Infinity, side = 0, along = 0, nearest;
    for (let i = 0; i < s.n; i++) {
      const p = s.samples[i], dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz;
      if (d < best) { best = d; side = dz * p.dx - dx * p.dz; along = p.s; nearest = p; }
    }
    return { side, along, nearest, distance: Math.sqrt(best) };
  }

  // Menor desvío que libra a la vez a todos los que estorban.
  function chooseShift(s) {
    const { lateral } = s.agent;
    s.blocks.sort((a, b) => a.gap - b.gap);
    // Prefiere la derecha y no cambia de lado a medio rodeo.
    const cost = x => Math.abs(x) + 1.5 * Math.abs(x - s.goal) + (x < 0 ? .15 : 0);
    // Si no hay un desvío que sirva para todos, primero los más próximos.
    s.shift = lateral;
    for (let n = s.blocks.length; n >= 0; n--) {
      const blocks = s.blocks.slice(0, n);
      const free = x => blocks.every(({ side, radius, gap }) => Math.abs(x - side) >= radius - .001 &&
        (gap > .8 || Math.abs(lateral - side) < radius * .3 || (x > side) === (lateral > side)));
      const options = [0, s.min, s.max, ...blocks.flatMap(({ side, radius }) => [side - radius, side + radius])]
        .map(x => s.min ? Math.max(x, s.min) : s.max ? Math.min(x, s.max) : x).filter(free);
      if (!options.length) continue;
      s.shift = options.reduce((a, b) => cost(b) < cost(a) ? b : a);
      break;
    }
    s.goal = s.shift;
    for (const { side, radius, gap, other } of s.blocks) {
      if (Math.abs(s.agent.lateral - side) < radius * .9) restrain(s, other, gap);
    }
  }
  function avoid(s, other) {
    const { side, along, distance, nearest } = project(s, other.body.x, other.body.z);
    // Atravesado ocupa su largo, no su ancho.
    const cos = Math.abs(nearest.dx * other.body.dx + nearest.dz * other.body.dz), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const { l, w } = other.agent.half;
    const radius = s.agent.half.w + cos * w + sin * l + sideGap(s.agent, other.agent);
    const body = s.agent.half.l + cos * l + sin * w;
    if (other.fixed && along <= 0) return;
    if (along < -body || distance > Math.abs(side) + body || Math.abs(side) > radius + Math.abs(s.agent.lateral) + 1.5) return;
    // Su ruta termina donde ya hay alguien: se queda detrás.
    if (s.agent.left < along + body + .3 && Math.abs(s.agent.lateral - side) < radius) {
      restrain(s, other, along - body - .25);
      if (!other.fixed && s.agent.speed < .05 && s.limit < .05) s.resting = true;
      return;
    }
    s.blocks.push({ side, radius, gap: along - body - .1, other });
  }

  function resolve(a, b, key, dt) {
    const A = a.agent, B = b.agent;
    const radius = A.half.w + B.half.w + sideGap(A, B);
    const margin = A.kind === 'person' && B.kind === 'person' ? .1 : 0;
    const r2 = (radius + margin) ** 2;
    const reach = A.half.l + a.reach + B.half.l + b.reach + radius;
    if ((a.center.x - b.center.x) ** 2 + (a.center.z - b.center.z) ** 2 > reach * reach) { pairs.delete(key); return; }
    if (stopped(a) || stopped(b)) {
      pairs.delete(key);
      if (!stopped(a)) avoid(a, b);
      else if (!stopped(b)) avoid(b, a);
      return;
    }
    let first = Infinity, front = Infinity, hitA, hitB, faceA, faceB, near = Infinity, alongA = 0, alongB = 0;
    let firstA = Infinity, firstB = Infinity, lastA = 0, lastB = 0, aInB = false, bInA = false;
    const va = Math.max(.3, A.cruise), vb = Math.max(.3, B.cruise), la = A.half.l + .01, lb = B.half.l + .01;
    for (let i = 0; i < a.n; i++) {
      const p = a.samples[i];
      for (let j = 0; j < b.n; j++) {
        const q = b.samples[j], time = Math.max((p.s - la) / va, (q.s - lb) / vb, 0);
        // De frente se juzga con las rutas; lo demás, con el lugar que ocupan.
        if (time < front && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= r2) { front = time; faceA = p; faceB = q; }
        const d = (p.ax - q.ax) ** 2 + (p.az - q.az) ** 2;
        if (d > r2) continue;
        if (time < first) { first = time; hitA = p; hitB = q; }
        const score = d + .05 * time;
        if (score < near) { near = score; alongA = p.s; alongB = q.s; }
        if (p.s < firstA) firstA = p.s;
        if (q.s < firstB) firstB = q.s;
        if (p.s > lastA) lastA = p.s;
        if (q.s > lastB) lastB = q.s;
        if (p.s <= la && q.s > lb) aInB = true; // a ocupa el camino de b
        if (q.s <= lb && p.s > la) bInA = true;
      }
    }
    const opposite = (p, q) => p && p.dx * q.dx + p.dz * q.dz < -.6;
    if (first === Infinity && front === Infinity) { pairs.delete(key); return; }
    if (!pairs.has(key)) pairs.set(key, { type: '', first: 0, side: 0, age: 0 });
    const pair = pairs.get(key);
    pair.age += dt;

    if (opposite(faceA, faceB) || (!faceA && opposite(hitA, hitB))) {
      const [p, q] = faceA ? [faceA, faceB] : [hitA, hitB];
      const { side } = project(a, q.x, q.z);
      // En una vereda curva la proyección cambia de signo. Mantener la
      // derecha y reservar margen para volver al centro después del cruce.
      const walkers = A.kind === 'person' && B.kind === 'person';
      if (pair.type !== 'frente') {
        const passLeft = !walkers && side > radius * .6;
        Object.assign(pair, { type: 'frente', first: 0, side: passLeft ? -1 : 1 });
      }
      const need = radius + pair.side * side + (walkers ? .2 : 0);
      if (need <= 0) return;
      const share = isCar(A) === isCar(B) ? .5 : isCar(A) ? .2 : .8;
      for (const [s, amount] of [[a, need * share], [b, need * (1 - share)]]) {
        if (pair.side > 0) s.min = Math.max(s.min, amount);
        else s.max = Math.min(s.max, -amount);
      }
      if (pair.side * (A.lateral + B.lateral) < need * .85) {
        const gap = (p.s - A.half.l + q.s - B.half.l) / 2;
        restrain(a, b, gap);
        restrain(b, a, gap);
      }
      return;
    }
    if (first === Infinity) { pairs.delete(key); return; }
    const type = hitA.dx * hitB.dx + hitA.dz * hitB.dz > .5 ? 'fila' : 'cruce';
    if (pair.type !== type) Object.assign(pair, { type, first: 0, age: 0, ceded: false });

    if (pair.type === 'fila') {
      const order = alongA - alongB, body = A.half.l + B.half.l;
      if (!pair.first || Math.abs(order) > body * .5) pair.first = order > 0 ? 2 : 1;
      const [lead, follower, distance] = pair.first === 1 ? [a, b, -order] : [b, a, order];
      restrain(follower, lead, distance - body - standoff(A, B), lead.agent.speed);
      return;
    }

    if (aInB !== bInA) pair.first = aInB ? 1 : 2;
    // Al llegar juntos a un cruce libre, el vehículo cede a peatones y animales.
    else if (!pair.first && A.kind === 'vehicle' && ['person', 'animal'].includes(B.kind)) pair.first = 2;
    else if (!pair.first && B.kind === 'vehicle' && ['person', 'animal'].includes(A.kind)) pair.first = 1;
    else if (!pair.first) pair.first = (firstA - la) / va <= (firstB - lb) / vb ? 1 : 2;
    else if (!aInB && pair.age > 2) {
      // Quien tiene el paso está atorado en otra parte: lo cede.
      const holder = pair.first === 1 ? a : b;
      if (holder.stuck > 1.5) { pair.first = 3 - pair.first; pair.age = 0; }
    }
    const [winner, loser, entry, exit, inside] = pair.first === 1 ? [a, b, firstB, lastA, aInB] : [b, a, firstA, lastB, bInA];
    const gap = entry - loser.agent.half.l - .2;
    restrain(loser, winner, gap);
    loser.stop = Math.min(loser.stop, gap);
    crossings.push({ pair, winner, exit, inside });
  }

  function decide(dt) {
    const active = [];
    crossings = [];
    for (const s of state) {
      s.limit = s.stop = Infinity; s.blocker = null; s.min = s.max = 0; s.blocks.length = 0;
      if (s.agent.present === false) { s.stuck = s.ghost = 0; continue; }
      sample(s);
      active.push(s);
    }
    for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
      resolve(active[i], active[j], `${state.indexOf(active[i])}|${state.indexOf(active[j])}`, dt);
    }
    // No comparar objetos fijos entre sí. Solo interesan los que están al
    // alcance de un vehículo y en una capa visible.
    for (const s of active) {
      if (s.agent.kind !== 'vehicle' || stopped(s)) continue;
      for (const obstacle of obstacles) {
        const { body, agent } = obstacle;
        const reach = s.reach + s.agent.half.l + agent.half.l + agent.half.w + 3;
        if (Math.abs(body.x - s.center.x) > reach || Math.abs(body.z - s.center.z) > reach || !agent.present) continue;
        avoid(s, obstacle);
      }
    }
    // No entrar a un cruce si más adelante hay que ceder el paso y se quedaría
    // estorbando en medio: cede también aquí. Uno por vez, para no alternar.
    for (const s of active) if (!stopped(s)) chooseShift(s);
    const box = crossings.find(({ pair, winner, exit, inside }) => !inside && !pair.ceded && winner.stop < exit + winner.agent.half.l);
    if (box) { box.pair.first = 3 - box.pair.first; box.pair.ceded = true; box.pair.age = 0; }
    for (const s of state) {
      const blocked = !stopped(s) && s.limit < .05 && s.blocker?.agent.speed < .05;
      s.stuck = blocked ? s.stuck + dt : 0;
      // Nudo sin salida (varios esperándose entre sí): uno avanza despacio.
      if (s.stuck > 8 && s.agent.kind !== 'vehicle' && !s.blocker?.fixed && !state.some(other => other.ghost > 0 && other !== s)) { s.ghost = 4; s.stuck = 0; }
      if (s.blocker?.fixed) s.ghost = 0;
      if (s.ghost > 0) { s.ghost -= dt; s.limit = Math.max(s.limit, s.agent.cruise * .4); }
    }
  }

  return {
    update(dt) {
      if (!(dt > 0)) return;
      pending += dt;
      if (pending >= TICK) { decide(pending); pending = 0; }
      for (const s of state) {
        const { agent } = s;
        if (stopped(s)) { agent.speed = 0; continue; }
        const target = Math.min(agent.cruise, s.limit), change = target - agent.speed;
        const rate = change > 0 ? Math.max(.8, agent.cruise * .45) : braking(agent) * (s.limit < .3 ? 3 : 1.3);
        agent.speed += Math.max(-rate * dt, Math.min(rate * dt, change));
        const slope = (isCar(agent) ? .35 : .8) * (s.shift ? 1 : .6);
        // Apartarse no puede depender sólo de avanzar: con el paso cerrado, un
        // paso de lado despacio evita el choque.
        const travel = Math.max(slope * agent.speed, s.shift ? (isCar(agent) ? .45 : .5) : 0) * dt;
        agent.lateral += Math.max(-travel, Math.min(travel, s.shift - agent.lateral));
      }
    },
    resting: agent => state.some(s => s.agent === agent && s.resting),
    get waiting() { return state.filter(s => s.stuck > 0).length; },
    get forced() { return state.filter(s => s.ghost > 0).length; },
  };
}
