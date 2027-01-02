// node tools/traffic/peatones.mjs
import assert from 'node:assert/strict';
import { createTraffic } from '../../pc/traffic.js';

function actor(kind, x, z, cruise) {
  const car = kind === 'vehicle';
  return {
    kind, x, z, cruise, present: true, left: Infinity,
    half: car ? { l: 2.35, w: .82 } : kind === 'animal' ? { l: 1.1, w: .4 } : { l: .21, w: .2 },
    at(s, out) {
      out.x = this.x + (car ? s : 0);
      out.z = this.z + (car ? 0 : s);
      return out;
    },
  };
}

for (const kind of ['person', 'animal']) for (const dt of [1 / 60, .1, .25]) {
  for (const reverse of [true, false]) {
    const car = actor('vehicle', -16, 0, 8);
    const person = actor(kind, 0, -3, 1.5);
    const traffic = createTraffic(reverse ? [person, car] : [car, person]);
    let stopped = false;
    for (let t = 0; t < 10; t += dt) {
      traffic.update(dt);
      assert.equal(person.speed, person.cruise);
      assert.equal(person.lateral, 0);
      car.x += dt * car.speed;
      person.z += dt * person.speed;
      if (Math.abs(person.z) < 1.25) {
        assert.ok(car.x < -2.75);
        if (car.speed === 0 && car.braking) stopped = true;
      }
    }
    assert.ok(stopped && car.x > 5);
  }

  // Nunca se ignora a quien está sin ruta, aunque pasen más de ocho segundos.
  const car = actor('vehicle', -4, 0, 12);
  const person = actor(kind, 0, 0, 0);
  const traffic = createTraffic([car], [{ fixed: true, body: person.at(0, {}), agent: person }]);
  for (let t = 0; t < 25; t += dt) {
    traffic.update(dt);
    car.x += dt * car.speed;
    assert.ok(car.x < -2.75);
  }
  assert.equal(traffic.forced, 0);
  assert.equal(car.speed, 0);
  person.present = false;
  for (let t = 0; t < 3; t += dt) traffic.update(dt);
  assert.ok(car.speed > 0);
}
