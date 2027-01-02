// Media Luna · convivencia entre recorridos
// ------------------------------------------------------------------------
// Cada vehículo o personaje con ruta mira lo que tiene por delante y ajusta
// su velocidad. Las rutas trazadas no se modifican.
//   · Mismo sentido: el de atrás frena y sigue al de adelante con un margen.
//   · Cruce: uno se detiene y deja pasar al otro. Los vehículos ceden a personas
//     y animales.
//   · De frente: uno casi se detiene a su derecha y el otro pasa despacio.
//   · Detenido en el camino (estacionado o al final de su ruta): se rodea.
// Cada encuentro se decide una vez y se mantiene hasta que termina: recalcular
// a cada instante quién cede o hacia qué lado hacía que «bailaran».
// Sin nadie cerca, cada uno recupera su velocidad. No depende del motor 3D.
//
// Un participante expone: kind, half {l, w}, cruise (m/s), present, still
// (estacionado o terminado), left (metros que faltan para terminar; Infinity si
// repite) y at(s, out) = punto de su ruta a s metros por
// delante (s < 0, hacia atrás). Aquí se le asignan speed, lateral (metros a
// la derecha de su ruta), drift (grados que gira al apartarse) y braking (frena o
// espera: luces de alto).
const TICK = .05;
const hasPriority = agent => agent.kind === 'person' || agent.kind === 'animal';
const isCar = agent => agent.kind === 'vehicle' || agent.half.l > 1; // o algo de ese tamaño
const standoff = (a, b) => isCar(a) && isCar(b) ? 1.6 : isCar(a) || isCar(b) ? 1.4 : .5;
const sideGap = (a, b) => isCar(a) && isCar(b) ? .25 : isCar(a) || isCar(b) ? .25 : .08;
const SETTLE = .6; // s que debe durar un cambio para creerlo
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const braking = agent => Math.max(2.5, agent.cruise * .9);

// obstacles: objetos sin ruta ({fixed, body, agent}) que los vehículos esquivan.
// gates: portones automáticos (gates.js) que abren al acercarse y detienen mientras tanto.
export function createTraffic(agents, obstacles = [], gates = [], bridges = null) {
  obstacles.forEach((obstacle, i) => { obstacle.index = agents.length + i; });
  const pairs = new Map(), ignored = new Set();
  const begin = (agent, index) => {
    agent.speed = agent.cruise;
    agent.lateral = agent.drift = 0;
    agent.braking = false;
    return { agent, index, stuck: 0, samples: [], n: 0, limit: Infinity, stop: Infinity, blocker: null, shift: 0, goal: 0, min: 0, max: 0, blocks: [], resting: false, slide: 0, goalAge: 9, allowed: Infinity, rising: 0, halted: false, last: 0, brakeHold: 0 };
  };
  const state = agents.map(begin);
  let pending = TICK, crossings = [];
  let forced = 0;
  const keyOf = (a, b) => a.index < b.index ? `${a.index}|${b.index}` : `${b.index}|${a.index}`;
  const stopped = s => s.fixed || s.agent.still || s.resting;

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
    const most = isCar(s.agent) ? 4.2 : 2.4;
    s.shift = clamp(lateral, -most, most);
    for (let n = s.blocks.length; n >= 0; n--) {
      const blocks = s.blocks.slice(0, n);
      const free = x => blocks.every(({ side, radius, gap }) => Math.abs(x - side) >= radius - .001 &&
        (gap > .8 || Math.abs(lateral - side) < radius * .3 || (x > side) === (lateral > side)));
      const options = [0, s.min, s.max, ...blocks.flatMap(({ side, radius }) => [side - radius, side + radius])]
        .map(x => s.min ? Math.max(x, s.min) : s.max ? Math.min(x, s.max) : x).filter(x => Math.abs(x) <= most && free(x));
      if (!options.length) continue;
      s.shift = options.reduce((a, b) => cost(b) < cost(a) ? b : a);
      break;
    }
    // Otro lado o más desvío sólo si hace falta de verdad y no acaba de cambiar.
    const grows = s.shift * s.goal >= 0 && Math.abs(s.shift) > Math.abs(s.goal);
    if (!grows && (Math.abs(s.shift - s.goal) < .12 || s.goalAge < 1.2)) s.shift = s.goal;
    else if (grows && s.shift * s.goal > 0) s.goal = s.shift;
    else { s.goal = s.shift; s.goalAge = 0; }
    for (const { side, radius, gap, other } of s.blocks) {
      if (Math.abs(s.agent.lateral - side) < radius * .85) restrain(s, other, gap);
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
      if (!other.fixed && s.agent.speed < .05 && s.limit < Math.max(.05, s.agent.cruise * .12)) s.resting = true;
      return;
    }
    s.blocks.push({ side, radius, gap: along - body - .1, other });
  }

  // Peatones y animales nunca entran al arbitraje ni al desbloqueo por tiempo.
  function yieldToPriority(car, other) {
    const v = car.agent, p = other.agent;
    const front = v.half.l / .94;
    const radius = v.half.w / .82 + Math.hypot(p.half.l, p.half.w) + .25;
    const reach = front + car.reach + radius + (other.reach || 0);
    if (Math.hypot(car.body.x - other.body.x, car.body.z - other.body.z) > reach) return;

    // Si comparten la misma senda de frente, quien tiene preferencia rodea el auto parado.
    const facing = car.body.dx * other.body.dx + car.body.dz * other.body.dz;
    if (!stopped(other) && (stopped(car) || (facing < -.7 && v.speed < .05))) {
      avoid(other, car);
      // No arrancar a mitad del rodeo: se perdería el desvío del paso.
      const dx = other.body.x - car.body.x, dz = other.body.z - car.body.z;
      if (facing < -.7 && Math.abs(dx * car.body.dx + dz * car.body.dz) < front + 1 &&
          Math.abs(dx * car.body.dz - dz * car.body.dx) < radius + .6) {
        car.limit = car.stop = car.priorityRoom = 0;
        return;
      }
    }
    if (stopped(car)) return;
    const fixed = stopped(other);
    const horizon = Math.max(2, v.speed / braking(v) + .8);
    const look = fixed ? 0 : Math.min(p.left ?? Infinity, p.speed * horizon);
    for (let i = 0; i < car.n; i++) {
      const a = car.samples[i];
      if (a.s < 0) continue;
      if (a.s > (v.left ?? Infinity) + front) break;
      for (let j = -1; j < (fixed ? 0 : other.n); j++) {
        const b = j < 0 ? other.body : other.samples[j];
        if (j >= 0 && b.s < 0) continue;
        if (j >= 0 && b.s > look) break;
        const dx = (j < 0 ? b.x : b.ax) - a.ax;
        const dz = (j < 0 ? b.z : b.az) - a.az;
        if (dx * dx + dz * dz > radius * radius) continue;
        const gap = a.s - front - .35;
        car.stop = Math.min(car.stop, gap);
        car.priorityRoom = Math.min(car.priorityRoom, Math.max(0, gap));
        restrain(car, null, gap);
        if (gap <= 1.5 + v.cruise ** 2 / (2 * braking(v))) car.limit = 0;
        return;
      }
    }
  }

  function resolve(a, b, key, dt) {
    if (a.agent.kind === 'vehicle' && hasPriority(b.agent)) return yieldToPriority(a, b);
    if (b.agent.kind === 'vehicle' && hasPriority(a.agent)) return yieldToPriority(b, a);
    const A = a.agent, B = b.agent;
    const radius = A.half.w + B.half.w + sideGap(A, B);
    // Peatones: reconocerse un poco antes y reservar margen en veredas curvas.
    const walkers = A.kind === 'person' && B.kind === 'person', r2 = (radius + (walkers ? .1 : 0)) ** 2;
    const reach = A.half.l + a.reach + B.half.l + b.reach + radius;
    if ((a.center.x - b.center.x) ** 2 + (a.center.z - b.center.z) ** 2 > reach * reach) { pairs.delete(key); return; }
    // Ya se bloquearon una vez: se ignoran hasta separarse.
    if (ignored.has(key)) {
      if (Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z) > A.half.l + B.half.l + 3) ignored.delete(key);
      return;
    }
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
        // A qué distancia queda b sobre la ruta de a, sin saltos entre muestras.
        if (score < near) { near = score; alongA = p.s + (q.ax - p.ax) * p.dx + (q.az - p.az) * p.dz; alongB = q.s; }
        if (p.s < firstA) firstA = p.s;
        if (q.s < firstB) firstB = q.s;
        if (p.s > lastA) lastA = p.s;
        if (q.s > lastB) lastB = q.s;
        if (p.s <= la && q.s > lb) aInB = true; // a ocupa el camino de b
        if (q.s <= lb && p.s > la) bInA = true;
      }
    }
    const touching = first < Infinity || front < Infinity;
    let pair = pairs.get(key);
    if (!touching && !pair) return;
    if (!pair) pairs.set(key, pair = { type: '', first: 0, side: 1, age: 0, doubt: 0 });
    pair.age += dt;

    const opposite = (p, q) => p && p.dx * q.dx + p.dz * q.dz < -.6;
    const type = !touching ? '' : opposite(faceA, faceB) || (!faceA && opposite(hitA, hitB)) ? 'frente'
      : first === Infinity ? '' : hitA.dx * hitB.dx + hitA.dz * hitB.dz > .5 ? 'fila' : 'cruce';
    if (type !== pair.type) {
      pair.doubt += dt;
      if (pair.type && pair.doubt < (type === 'frente' ? .1 : SETTLE)) { if (pair.type !== 'frente') { if (first === Infinity) return; } }
      else if (!type) { pairs.delete(key); return; }
      else Object.assign(pair, { type, first: 0, age: 0, doubt: 0, ceded: false, needA: 0, needB: 0 });
    } else pair.doubt = 0;

    if (pair.type === 'frente') {
      const [p, q] = faceA ? [faceA, faceB] : [hitA, hitB];
      if (!pair.first) {
        // Entre los demás participantes, cede el más lento si son de tamaño similar.
        pair.first = isCar(A) !== isCar(B) ? (isCar(A) ? 1 : 2) : A.cruise >= B.cruise ? 1 : 2;
        pair.side = !walkers && project(a, q.x, q.z).side > radius * .6 ? -1 : 1;
      }
      if (p) {
        // Durante el encuentro el espacio sólo puede crecer: así no van y vienen.
        const need = Math.max(0, radius + pair.side * project(a, q.x, q.z).side + (walkers ? .2 : 0));
        const share = isCar(A) === isCar(B) ? .5 : isCar(A) ? .2 : .8;
        pair.needA = Math.max(pair.needA, need * share); pair.needB = Math.max(pair.needB, need * (1 - share));
      }
      const gap = p ? Math.max(0, p.s - A.half.l + q.s - B.half.l) / 2 : 0;
      for (const [s, other, amount, passes] of [[a, b, pair.needA, pair.first === 1], [b, a, pair.needB, pair.first === 2]]) {
        if (pair.side > 0) s.min = Math.max(s.min, amount);
        else s.max = Math.min(s.max, -amount);
        // Nunca los dos parados: nadie pasaría.
        const apart = pair.side * (A.lateral + B.lateral) > (pair.needA + pair.needB) * .8 - .1;
        const slow = s.agent.cruise * (apart ? (passes ? .5 : .25) : passes ? .35 : .15);
        const limit = Math.max(slow, Math.sqrt(1.2 * braking(s.agent) * Math.max(0, gap - 1)));
        if (limit < s.limit) { s.limit = limit; s.blocker = other; }
      }
      return;
    }

    if (pair.type === 'fila') {
      const order = alongA - alongB, body = A.half.l + B.half.l;
      if (!pair.first || Math.abs(order) > body * .5) pair.first = order > 0 ? 2 : 1;
      const [lead, follower, distance] = pair.first === 1 ? [a, b, -order] : [b, a, order];
      restrain(follower, lead, distance - body - standoff(A, B), lead.agent.speed);
      return;
    }

    if (aInB !== bInA) pair.first = aInB ? 1 : 2;
    else if (!pair.first) {
      // Desempate por tamaño para los cruces sin prioridad explícita.
      const room = isCar(A) ? firstA - A.half.l - .2 : firstB - B.half.l - .2, car = isCar(A) ? A : B;
      const canStop = room > car.speed ** 2 / (2 * braking(car));
      pair.first = isCar(A) !== isCar(B) && canStop ? (isCar(A) ? 2 : 1) : (firstA - la) / va <= (firstB - lb) / vb ? 1 : 2;
    }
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

  // Una vía por puente. Detectar los accesos sobre el recorrido, no solo
  // por proximidad: una calle paralela al río puede pasar junto al tablero.
  function approach(s, lane) {
    const { agent, body } = s;
    const half = agent.half.l / .94;
    const x = body.x - lane.x, z = body.z - lane.z;
    const along = x * lane.dx + z * lane.dz;
    const side = z * lane.dx - x * lane.dz;
    const facing = body.dx * lane.dx + body.dz * lane.dz;
    const extent = half * Math.abs(facing) + agent.half.w * Math.abs(body.dz * lane.dx - body.dx * lane.dz);
    if (Math.abs(along) <= lane.length + extent && Math.abs(side) <= lane.width) {
      return { s, inside: true, dir: Math.sign(facing), half, gap: 0 };
    }
    if (stopped(s) || Math.abs(along) > lane.length + half + s.reach) return;
    const dir = along < 0 ? 1 : -1;
    for (let i = 0; i < s.n; i++) {
      const p = s.samples[i];
      if (p.s < 0 || p.s > agent.left + half) continue;
      const u = p.x - lane.x, v = p.z - lane.z;
      const forward = dir * (p.dx * lane.dx + p.dz * lane.dz);
      const remaining = -lane.length - dir * (u * lane.dx + v * lane.dz);
      if (forward < .5 || remaining > 0 || remaining < -2 * lane.length ||
          Math.abs(v * lane.dx - u * lane.dz) > lane.width) continue;
      const gap = Math.max(0, p.s + remaining / forward - half);
      return { s, dir, half, gap, eta: gap / Math.max(.1, agent.speed) };
    }
  }

  const bridgePairs = new Set(), turnouts = new Map();
  // Con rutas coincidentes, dejar al primero salir por el centro y pasar
  // junto al segundo antes de que este regrese a su trayectoria.
  function leaveExitFree(waiter, leader, key) {
    const a = waiter.body, b = leader.body;
    const dx = b.x - a.x, dz = b.z - a.z;
    const gap = dx * a.dx + dz * a.dz;
    const length = (waiter.agent.half.l + leader.agent.half.l) / .94;
    if (gap < -length - .5 || a.dx * b.dx + a.dz * b.dz > -.5) return false;
    const width = (waiter.agent.half.w + leader.agent.half.w) / .82;
    const side = dz * a.dx - dx * a.dz;
    const center = side + waiter.agent.lateral;
    if (Math.abs(center) > width + .45) return false;
    const target = center > .2 ? center - width - .45 : center + width + .45;
    if (target > 0) waiter.min = Math.max(waiter.min, target);
    else waiter.max = Math.min(waiter.max, target);
    waiter.turnout = true;
    if (Math.abs(side) < width + .15) {
      const room = Math.max(0, gap - length - .55);
      leader.priorityRoom = Math.min(leader.priorityRoom, room);
      restrain(leader, null, room);
    }
    bridgePairs.add(key);
    return true;
  }
  function bridgePriority(active) {
    bridgePairs.clear();
    if (!bridges) return;
    const lanes = bridges.lanes();
    for (const [key, { waiter, leader, lane }] of turnouts) {
      if (!lanes.includes(lane) || !active.includes(waiter) || !active.includes(leader) ||
          !leaveExitFree(waiter, leader, key)) {
        turnouts.delete(key);
        continue;
      }
      waiter.priorityRoom = waiter.limit = waiter.stop = 0;
    }
    for (const lane of lanes) {
      const cars = [];
      for (const s of active) {
        if (s.agent.kind !== 'vehicle') continue;
        const car = approach(s, lane);
        if (car) cars.push(car);
      }
      if (!cars.length) continue;
      // La ocupación real manda sobre la estimación de llegada. En empate
      // antes de entrar se conserva el orden estable de la escena.
      const first = cars.find(c => c.inside) || cars.reduce((a, b) => a.eta <= b.eta ? a : b);
      for (const car of cars) {
        if (car.inside || car.dir === first.dir) continue;
        const s = car.s;
        // Reservar espacio para que salga también la parte trasera del primero.
        const room = Math.max(0, car.gap - 2 * first.half - 2);
        restrain(s, null, room);
        s.priorityRoom = Math.min(s.priorityRoom, room);
        s.stop = Math.min(s.stop, room);
        if (room < .3) s.limit = 0;
        for (const other of cars) {
          if (other.dir !== first.dir) continue;
          const key = keyOf(s, other.s);
          pairs.delete(key);
          bridgePairs.add(key);
          if (leaveExitFree(s, other.s, key) && other.inside && room < .3) {
            turnouts.set(key, { waiter: s, leader: other.s, lane });
          }
        }
      }
    }
  }

  function decide(dt) {
    const active = [];
    crossings = [];
    for (const s of state) {
      s.turnout = false;
      s.priorityRoom = s.limit = s.stop = Infinity; s.blocker = null; s.min = s.max = 0; s.blocks.length = 0;
      if (s.agent.present === false) { s.stuck = 0; continue; }
      sample(s);
      active.push(s);
    }
    bridgePriority(active);
    for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
      const key = keyOf(active[i], active[j]);
      if (!bridgePairs.has(key)) resolve(active[i], active[j], key, dt);
    }
    // Los objetos fijos sólo importan a los vehículos que los tienen cerca.
    for (const s of active) {
      if (s.agent.kind !== 'vehicle' || stopped(s)) continue;
      for (const obstacle of obstacles) {
        const { body, agent } = obstacle, key = keyOf(s, obstacle);
        const reach = s.reach + s.agent.half.l + agent.half.l + agent.half.w + 3;
        if (Math.abs(body.x - s.center.x) > reach || Math.abs(body.z - s.center.z) > reach || !agent.present) { ignored.delete(key); continue; }
        if (hasPriority(agent)) yieldToPriority(s, obstacle);
        else if (!ignored.has(key)) avoid(s, obstacle);
      }
    }
    // Ante un portón sin abrir se espera; a nadie se le culpa del alto.
    for (const gate of gates) {
      gate.sense(agents);
      for (const s of active) {
        const gap = stopped(s) ? Infinity : gate.room(s.agent);
        if (gap === Infinity) continue;
        restrain(s, null, gap);
        s.stop = Math.min(s.stop, gap);
      }
    }
    // No entrar a un cruce si más adelante hay que ceder el paso y se quedaría
    // estorbando en medio: cede también aquí. Uno por vez, para no alternar.
    for (const s of active) if (!stopped(s)) chooseShift(s);
    const box = crossings.find(({ pair, winner, exit, inside }) => !inside && !pair.ceded && winner.stop < exit + winner.agent.half.l);
    if (box) { box.pair.first = 3 - box.pair.first; box.pair.ceded = true; box.pair.age = 0; }
    for (const s of state) {
      const blocked = !stopped(s) && s.blocker && s.agent.speed < .05 && s.limit < Math.max(.05, s.agent.cruise * .1) && s.blocker.agent.speed < .05;
      s.stuck = blocked ? s.stuck + dt : 0;
      // Bloqueados: mejor un roce breve que un atasco. Formado detrás de otro
      // que también espera, aguanta más.
      const queued = s.blocker && !stopped(s.blocker) && pairs.get(keyOf(s, s.blocker))?.type === 'fila';
      if (s.stuck > (queued ? 14 : s.blocker?.fixed ? 8 : s.blocker && stopped(s.blocker) ? 3 : 6)) {
        if (s.agent.left < .5) { s.resting = true; continue; } // prácticamente llegó
        ignored.add(keyOf(s, s.blocker)); pairs.delete(keyOf(s, s.blocker));
        s.stuck = 0; forced++;
      }
    }
  }

  return {
    update(dt) {
      if (!(dt > 0)) return;
      pending += dt;
      if (pending >= TICK) { decide(pending); pending = 0; }
      for (const gate of gates) gate.step(dt);
      for (const s of state) {
        const { agent } = s;
        if (stopped(s)) { agent.speed = agent.drift = s.slide = 0; agent.braking = false; continue; }
        // Frena en cuanto hace falta. Si se detuvo, arranca cuando el paso lleva
        // un momento libre, no al primer hueco.
        s.rising = s.limit > agent.cruise * .1 ? s.rising + dt : 0;
        s.allowed = agent.speed < .05 && s.rising < SETTLE && agent.cruise > 0 && s.halted ? 0 : s.limit;
        s.halted = agent.speed < .05;
        const change = Math.min(agent.cruise, s.allowed) - agent.speed;
        const rate = change > 0 ? Math.max(.8, agent.cruise * .3) : braking(agent) * (s.limit < .3 ? 2.5 : 1);
        agent.speed += clamp(change, -rate * dt, rate * dt);
        // No recorrer más espacio del libre entre dos decisiones, incluso
        // si alguien apareció demasiado cerca para el frenado normal.
        if (Number.isFinite(s.priorityRoom)) {
          agent.speed = Math.min(agent.speed, s.priorityRoom / dt);
          s.priorityRoom = Math.max(0, s.priorityRoom - agent.speed * dt);
        }
        if (change < -.15 || (agent.speed < .1 && s.allowed < .3)) s.brakeHold = .45;
        else s.brakeHold -= dt;
        agent.braking = s.brakeHold > 0;
        // La ruta dio la vuelta: su derecha es ahora el otro lado.
        if (agent.lateral && agent.lateral === -s.last) { s.goal *= -1; s.shift *= -1; s.slide *= -1; }
        // Se aparta mientras avanza, con arranque y final suaves. Parado no se
        // desliza, salvo que lleve un rato sin otra forma de salir.
        s.goalAge += dt;
        const most = s.turnout ? .9 : Math.max(Math.min(.9, (isCar(agent) ? .32 : .6) * agent.speed), isCar(agent) ? (s.stuck > 1 ? .35 : s.min || s.max ? .2 : 0) : .4);
        const wanted = clamp((s.shift - agent.lateral) * 1.6, -most, most);
        s.slide = clamp(s.slide + clamp(wanted - s.slide, -1.4 * dt, 1.4 * dt), -most, most);
        agent.lateral += s.slide * dt;
        s.last = agent.lateral;
        agent.drift = clamp(Math.atan2(s.slide, Math.max(agent.speed, 1.2)) * 57.3, -16, 16);
      }
    },
    // Todos desde el principio de su ruta.
    reset() {
      pairs.clear(); ignored.clear(); turnouts.clear();
      for (const gate of gates) gate.reset();
      agents.forEach((agent, i) => { state[i] = begin(agent, i); });
      pending = TICK;
    },
    resting: agent => state.some(s => s.agent === agent && s.resting),
    get waiting() { return state.filter(s => s.stuck > 0).length; },
    // Un portón sigue en marcha aunque ya nadie se mueva.
    get moving() { return gates.some(gate => gate.moving || gate.lit); },
    get forced() { return forced; },
  };
}
