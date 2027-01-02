// node tools/traffic/paso-puente.mjs
import assert from 'node:assert/strict';
import { createTraffic } from '../../pc/traffic.js';

function test(angle, length, dir, reverse, dt, equal) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const lane = { x: 10, z: 30, dx, dz, length, width: 1.3 };
  const make = (sign, distance, cruise) => ({
    kind: 'vehicle', half: { l: 2.35, w: .82 }, cruise, sign,
    u: -sign * (length + distance), left: Infinity,
    at(ahead, out) {
      out.x = lane.x + dx * (this.u + this.sign * ahead);
      out.z = lane.z + dz * (this.u + this.sign * ahead);
      return out;
    },
  });
  const a = make(dir, equal ? 12 : 2, 4);
  const b = make(-dir, equal ? 12 : 14, equal ? 4 : 8);
  const traffic = createTraffic(reverse ? [b,a] : [a,b], [], [], { lanes: () => [lane] });
  const on = c => Math.abs(c.u) <= length + 2.5;
  let wait = false, first, passed = false;
  for (let i = 0; i < 45 / dt; i++) {
    traffic.update(dt);
    for (const c of [a,b]) c.u += c.sign * c.speed * dt;
    assert.ok(Math.abs(a.u - b.u) >= 5 || Math.abs(a.lateral + b.lateral) >= 2, 'roce al salir');
    assert.ok(!(on(a) && on(b)), 'ocupación simultánea');
    if (!first) first = on(a) ? a : on(b) ? b : null;
    if (!first) continue;
    const other = first === a ? b : a;
    if (on(first) && !other.speed && other.braking) wait = true;
    if (on(other)) passed = true;
  }
  if (!equal) assert.equal(first, a);
  assert.ok(wait && passed, JSON.stringify({ angle, length, dt, wait, passed }));
  assert.equal(traffic.forced, 0);
}
for (const dt of [1/60, .1]) for (const dir of [-1,1]) for (const reverse of [true,false]) {
  test(.79, 8, dir, reverse, dt, false);
  test(0, 2.07, dir, reverse, dt, true);
}
