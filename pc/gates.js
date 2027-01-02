// Media Luna · portones automáticos
// ------------------------------------------------------------------------
// Un portón (entrada `gate` del catálogo) abre cuando la ruta de un vehículo está por
// cruzarlo, lo detiene hasta que el paso queda libre y cierra cuando ya no hay nadie.
// Personas y animales con ruta también lo abren: nadie atraviesa la hoja.
// traffic.js lo actualiza y respeta; no depende del motor 3D.
//
// gate (metros del modelo, sin escala): width = claro, line = z de la hoja,
// travel = recorrido hacia +X, sensor = a qué distancia detecta, speed = m/s.
const STEP = .4, HOLD = 1.6; // s que espera abierto después del último
const ease = t => t * t * (3 - 2 * t);
const isCar = agent => agent.kind === 'vehicle' || agent.half.l > 1;

// pose: {x, z, dx, dz, scale}: centro del paso y dirección de su eje X en el mapa.
export function createGate({ width, line = 0, travel, sensor = 12, speed = 1.5 }, pose, { present = () => true, show = () => {} } = {}) {
  const { x, z, dx, dz, scale = 1 } = pose, half = (width / 2 + .5) * scale, offset = line * scale;
  const duration = travel / speed, point = { x: 0, z: 0 };
  let open = 0, clear = Infinity, shown = -1, moving = false;
  const local = () => { const a = point.x - x, b = point.z - z; return [a * dx + b * dz, b * dx - a * dz - offset]; };
  // Metros (desde el centro del participante) hasta que su ruta cruza la hoja.
  function crossing(agent) {
    const { l } = agent.half, reach = isCar(agent) ? sensor : 3.5;
    agent.at(0, point);
    const far = reach + l + half + 2;
    if (Math.hypot(point.x - x, point.z - z) > far + Math.abs(offset)) return Infinity;
    const last = Math.min(reach, agent.still ? 0 : agent.left) + l;
    let before;
    for (let s = -l - .5; ; s = Math.min(last, s + STEP)) {
      agent.at(s, point);
      const now = local();
      if (before && now[1] * before[1] <= 0) {
        const t = before[1] === now[1] ? 0 : before[1] / (before[1] - now[1]), across = before[0] + (now[0] - before[0]) * t;
        if (Math.abs(across) <= half) return before[2] + (s - before[2]) * t;
      }
      if (s >= last) return Infinity;
      before = [now[0], now[1], s];
    }
  }
  const gate = {
    get open() { return open; },
    get moving() { return moving; },
    wanted: new Map(),
    // Cada cuánto decide el tráfico: quién está por cruzar.
    sense(agents) {
      gate.wanted.clear();
      if (!present()) return;
      for (const agent of agents) {
        if (agent.present === false) continue;
        const distance = crossing(agent);
        if (distance < Infinity) gate.wanted.set(agent, distance);
      }
    },
    // Metros libres antes de la línea de espera; Infinity si puede pasar.
    room(agent) {
      const distance = gate.wanted.get(agent);
      if (distance === undefined || open > .96 || distance < agent.half.l + .1) return Infinity;
      return distance - agent.half.l - (isCar(agent) ? 2.1 : .8) * Math.max(.5, scale);
    },
    step(dt) {
      clear = gate.wanted.size ? 0 : clear + dt;
      const goal = clear < HOLD ? 1 : 0, next = Math.max(0, Math.min(1, open + Math.sign(goal - open) * Math.min(Math.abs(goal - open), dt / duration)));
      moving = next !== open;
      open = next;
      if (moving || shown !== open) { show(ease(open) * travel, moving); shown = open; }
      else if (gate.lit) show(ease(open) * travel, false);
      gate.lit = moving;
    },
    reset() { open = 0; clear = Infinity; moving = false; shown = -1; gate.wanted.clear(); show(0, false); },
  };
  return gate;
}

// Mueve la hoja y enciende la baliza de una entidad ya montada en la escena.
const mounted = new WeakMap();
export function slideGate(entity, distance, moving) {
  if (!entity) return;
  let parts = mounted.get(entity);
  if (!parts) {
    const leaf = [], lamps = [];
    for (const render of entity.findComponents('render')) {
      if (render.entity.name === 'hoja-corrediza') leaf.push({ node: render.entity, rest: render.entity.getLocalPosition().clone() });
      for (const mesh of render.meshInstances) if (/^baliza/i.test(mesh.material.name || '')) {
        mesh.material = Object.assign(mesh.material.clone(), { name: mesh.material.name });
        lamps.push(mesh.material);
      }
    }
    mounted.set(entity, parts = { leaf, lamps, on: null });
  }
  for (const { node, rest } of parts.leaf) node.setLocalPosition(rest.x + distance, rest.y, rest.z);
  const on = moving && performance.now() % 700 < 380;
  if (on !== parts.on) {
    parts.on = on;
    for (const lamp of parts.lamps) { lamp.emissiveIntensity = on ? 9 : .6; lamp.update(); }
  }
}
